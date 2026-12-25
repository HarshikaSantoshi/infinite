import * as THREE from 'three'
import { Cosmos, COSMOS_POIS } from '../worlds/Cosmos'
import { Botopia, BOTOPIA_FOCUS_ITEMS } from '../worlds/Botopia'
import { Morph, MORPH_SCULPTURES } from '../worlds/Morph'
import { Abyss, ABYSS_REGIONS } from '../worlds/Abyss'
import { BotopiaSimulation } from '../simulation/BotopiaSimulation'
import { InputManager } from './InputManager'
import { PORTAL_GRAPH, portalsFor } from './graph'
import { clamp, easeInOut, lerp } from './random'
import { screenRay } from './math'
import { AmbientAudio } from './audio'
import { TransitionMachine } from './transition'
import type { ExperienceCallbacks, ExperienceState, Interaction, PortalDescriptor, PortalId, World, WorldId, WorldPose, WorldSnapshot } from './types'

interface Transition {
  portal: PortalDescriptor
  from: WorldId
  to: WorldId
  elapsed: number
  duration: number
  switched: boolean
  reverse: boolean
  restorePose?: WorldPose
  startPosition: THREE.Vector3
  startTarget: THREE.Vector3
  approachPosition: THREE.Vector3
  entryPose: WorldPose
  finalPose: WorldPose
}

const BACKGROUNDS: Record<WorldId, string> = { cosmos: '#050817', botopia: '#263b3b', morph: '#171310', abyss: '#060a1c' }
const EXPOSURES: Record<WorldId, number> = { cosmos: 1.12, botopia: 1.12, morph: 1.04, abyss: 1.12 }
const HINTS: Record<WorldId, string> = { cosmos: 'Drag to look · Shift-drag to pan · Q/E to drift · seek the amber relic', botopia: 'Drag to look · scroll to approach · click a bot or place to explore', morph: 'Drag to orbit · Shift-drag to pan · Q/E to walk the galleries · click a sculpture or aperture', abyss: 'Scroll or pinch to zoom · drag to wander · find the luminous core' }
const FOCUS_INFO: Record<string, { title: string; body: string }> = {
  depot: { title: 'The Depot', body: 'Crates of gathered moss, amber and violet wait beneath the warm windows.' },
  gardens: { title: 'The Garden Beds', body: 'Three raised beds of dwarf crops sit fenced away from the working paths.' },
  solar: { title: 'The Solar Array', body: 'A tilted panel turns the warm key light into a slow trickle of charge.' },
  construction: { title: 'The New Workshop', body: 'Scaffold and crates surround a building that grows only when materials arrive.' },
}
const TRANSITION_DURATION = 2.05
const APPROACH_DISTANCE: Record<PortalId, number> = { crystal: 2.8, workshop: 1.35, observatory: 0.9, aperture: 1.35, core: 0.55 }
const ENTRY_POSES: Record<WorldId, WorldPose> = {
  cosmos: { position: [2.15, 0.17, 3.15], target: [2.15, 0.14, 0.1] },
  botopia: { position: [3.2, 2.9, 5.2], target: [0.1, 0.7, 0] },
  morph: { position: [1.25, 3.62, -10.35], target: [1.25, 3.62, -12.69] },
  abyss: { position: [0, 0, 5], target: [0, 0, 0], zoom: 88, center: [-0.8115, 0.1732] },
}

export class Experience {
  readonly renderer: THREE.WebGLRenderer
  readonly scene = new THREE.Scene()
  readonly camera: THREE.PerspectiveCamera
  readonly worlds: Partial<Record<WorldId, World>> = {}
  readonly simulation = new BotopiaSimulation(25)
  readonly audio = new AmbientAudio()
  private canvas: HTMLCanvasElement
  private callbacks: ExperienceCallbacks
  private input: InputManager
  private current: WorldId = 'cosmos'
  private history: WorldSnapshot[] = []
  private transition: Transition | null = null
  private transitionMachine = new TransitionMachine()
  private frameId = 0
  private lastTime = 0
  private elapsed = 0
  private paused = false
  private reducedMotion = false
  private sound = false
  private selectedBot: number | null = null
  private followingBot: number | null = null
  private discovery: { id: string; title: string; body: string } | null = null
  private arrivalId = 0
  private lastProximityHint = ''
  private proximityClock = 0
  private lastNight = false
  private overlayScene = new THREE.Scene()
  private overlayCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private overlayMaterial: THREE.ShaderMaterial
  private lastConstruction = -1
  private frameAverage = 16
  private qualityReduced = false
  private disposed = false
  private warmed = new Set<WorldId>(['cosmos'])
  private prewarmQueue: WorldId[] = []
  private prewarmHandle: number | null = null

  constructor(canvas: HTMLCanvasElement, callbacks: ExperienceCallbacks) {
    this.canvas = canvas
    this.callbacks = callbacks
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.innerWidth < 700 ? 1 : 1.5))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.12
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 120)
    this.enterWorld(this.ensureWorld('cosmos'))
    this.warmed.add('cosmos')
    this.setBackground('cosmos')
    this.overlayMaterial = new THREE.ShaderMaterial({
      uniforms: { uProgress: { value: 0 }, uColor: { value: new THREE.Color('#e7ad62') }, uColor2: { value: new THREE.Color('#ffe9ba') }, uOrigin: { value: new THREE.Vector2(0.5, 0.5) }, uAspect: { value: 1 }, uReduced: { value: 0 } },
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `uniform float uProgress;uniform vec3 uColor;uniform vec3 uColor2;uniform vec2 uOrigin;uniform float uAspect;uniform float uReduced;varying vec2 vUv;void main(){vec2 q=vUv-uOrigin;q.x*=uAspect;float r=length(q);float approach=smoothstep(.16,.5,uProgress)*(1.-smoothstep(.55,.6,uProgress))*exp(-r*3.8)*(.24+.2*sin(r*11.-uProgress*14.));float crossIn=smoothstep(.52,.63,uProgress);float crossOut=1.-smoothstep(.67,.82,uProgress);float radius=mix(.08,1.05,crossIn);float veil=crossIn*crossOut*(1.-smoothstep(radius*.32,radius,r));float emission=crossIn*crossOut*exp(-r*2.7)*.42;float alpha=clamp(approach+veil*.44+emission,0.,.76);vec3 col=mix(uColor,uColor2,smoothstep(0.,.95,r)*.55+emission*.45);col=mix(col,vec3(1.),emission*.22);if(uReduced>.5){float d=sin(clamp(uProgress,0.,1.)*3.14159);alpha=d*.22;col=mix(uColor,uColor2,.5);}gl_FragColor=vec4(col,alpha);}`,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NormalBlending,
    })
    const overlay = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.overlayMaterial)
    this.overlayScene.add(overlay)
    this.input = new InputManager(canvas, {
      onTap: (x, y) => this.handleTap(x, y),
      onDrag: (dx, dy, x, y, pan) => {
        if (this.transition) return
        const world = this.currentWorld()
        if (pan) world.pan(dx, dy, this.camera)
        else world.drag(dx, dy, this.camera)
        if (world instanceof Morph) world.setPointer((x / this.canvas.clientWidth) * 2 - 1, (y / this.canvas.clientHeight) * 2 - 1)
      },
      onPan: (dx, dy) => { if (!this.transition) this.currentWorld().pan(dx, dy, this.camera) },
      onWheel: (delta, x, y) => { if (!this.transition) this.currentWorld().zoom(delta, x, y, this.camera) },
      onPinch: (scale, x, y) => { if (!this.transition) this.currentWorld().pinch(scale, this.camera, x, y) },
      onHover: (x, y) => this.handleHover(x, y),
    })
    window.addEventListener('resize', this.resize)
    window.addEventListener('keydown', this.keydown)
    document.addEventListener('visibilitychange', this.visibility)
    canvas.addEventListener('webglcontextlost', this.contextLost)
    this.resize()
    this.audio.setWorld('cosmos')
    this.emit()
    this.callbacks.onAnnouncement('Cosmos. There is always more within.')
    this.frameId = requestAnimationFrame(this.frame)
    this.schedulePrewarm()
  }

  private ensureWorld(id: WorldId): World {
    const existing = this.worlds[id]
    if (existing) return existing
    const world = id === 'cosmos' ? new Cosmos() : id === 'botopia' ? new Botopia(this.simulation) : id === 'morph' ? new Morph() : new Abyss()
    world.root.visible = false
    world.setReducedMotion(this.reducedMotion)
    this.scene.add(world.root)
    this.worlds[id] = world
    return world
  }

  private enterWorld(world: World, pose?: WorldPose): void {
    this.camera.fov = 45
    this.camera.updateProjectionMatrix()
    world.enter(this.camera, pose)
    world.resize(window.innerWidth, Math.max(1, window.innerHeight))
  }

  private currentWorld(): World {
    return this.worlds[this.current] ?? this.ensureWorld(this.current)
  }

  private prewarmWorld(id: WorldId): void {
    if (this.warmed.has(id) || id === this.current) return
    const world = this.ensureWorld(id)
    const currentWorld = this.worlds[this.current]
    const currentVisible = currentWorld?.root.visible ?? false
    for (const [worldId, other] of Object.entries(this.worlds)) {
      if (worldId !== id && other) other.root.visible = false
    }
    world.root.visible = true
    this.setBackground(id)
    try {
      if (id === 'morph') {
        this.renderer.compile(this.scene, this.camera)
        const textures = new Set<THREE.Texture>()
        world.root.traverse((object) => {
          const mesh = object as THREE.Mesh
          if (!mesh.material) return
          const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
          for (const material of materials) {
            const data = material as THREE.MeshStandardMaterial
            for (const texture of [data.map, data.emissiveMap, data.alphaMap, data.envMap, data.bumpMap, data.normalMap, data.roughnessMap, data.metalnessMap]) {
              if (texture) textures.add(texture)
            }
          }
        })
        textures.forEach((texture) => this.renderer.initTexture(texture))
      } else {
        const cullFlags: { object: THREE.Object3D; culled: boolean }[] = []
        world.root.traverse((object) => {
          const renderable = object as THREE.Mesh
          if (renderable.isMesh || (object as THREE.Points).isPoints) {
            cullFlags.push({ object, culled: object.frustumCulled })
            object.frustumCulled = false
          }
        })
        const viewport = new THREE.Vector4()
        const scissor = new THREE.Vector4()
        this.renderer.getViewport(viewport)
        this.renderer.getScissor(scissor)
        const scissorTest = this.renderer.getScissorTest()
        this.renderer.setScissorTest(true)
        this.renderer.setScissor(0, 0, 1, 1)
        this.renderer.setViewport(0, 0, 1, 1)
        this.renderer.render(this.scene, this.camera)
        this.renderer.setScissorTest(scissorTest)
        this.renderer.setScissor(scissor.x, scissor.y, scissor.z, scissor.w)
        this.renderer.setViewport(viewport.x, viewport.y, viewport.z, viewport.w)
        cullFlags.forEach(({ object, culled }) => { object.frustumCulled = culled })
      }
    } catch {
      /* prewarm is best-effort; the transition path still works */
    }
    world.root.visible = false
    if (currentWorld) currentWorld.root.visible = currentVisible
    this.setBackground(this.current)
    if (id !== 'morph') {
      try {
        this.renderer.render(this.scene, this.camera)
      } catch {
        /* ignore restore render failure */
      }
    }
    this.warmed.add(id)
  }

  private schedulePrewarm(): void {
    if (this.disposed || this.transition) return
    const targets: WorldId[] = []
    for (const portalId of portalsFor(this.current)) {
      const target = PORTAL_GRAPH[portalId].to
      if (target !== this.current && !this.warmed.has(target) && !targets.includes(target)) targets.push(target)
    }
    const priority: WorldId[] = ['abyss', 'cosmos', 'botopia', 'morph']
    const remaining = (['cosmos', 'botopia', 'morph', 'abyss'] as WorldId[]).filter((id) => id !== this.current && !this.warmed.has(id) && !targets.includes(id))
    remaining.sort((a, b) => priority.indexOf(a) - priority.indexOf(b))
    targets.push(...remaining)
    if (targets.length === 0) return
    this.prewarmQueue = targets
    this.pumpPrewarm()
  }

  private pumpPrewarm(): void {
    if (this.prewarmHandle !== null || this.disposed) return
    const run = (): void => {
      this.prewarmHandle = null
      if (this.disposed || this.transition || this.prewarmQueue.length === 0) return
      const id = this.prewarmQueue.shift()
      if (id && !this.warmed.has(id) && id !== this.current) this.prewarmWorld(id)
      if (this.prewarmQueue.length > 0) this.pumpPrewarm()
    }
    const idle = (window as typeof window & { requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number }).requestIdleCallback
    if (idle) this.prewarmHandle = idle(run, { timeout: 250 })
    else this.prewarmHandle = window.setTimeout(run, 120)
  }

  private disposeWorld(id: WorldId): void {
    const world = this.worlds[id]
    if (!world) return
    world.exit()
    this.scene.remove(world.root)
    world.dispose()
    delete this.worlds[id]
    this.warmed.delete(id)
  }

  private frame = (now: number): void => {
    if (this.disposed || document.hidden) return
    const rawDt = this.lastTime ? (now - this.lastTime) / 1000 : 0.016
    const dt = Math.min(rawDt, 0.05)
    this.lastTime = now
    this.frameAverage = this.frameAverage * 0.96 + rawDt * 1000 * 0.04
    if (this.frameAverage > 30 && !this.qualityReduced) {
      this.qualityReduced = true
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1))
    }
    if (!this.paused) this.elapsed += dt
    if (this.transition) this.updateTransition(dt)
    else if (!this.paused) this.currentWorld().update(dt, this.elapsed, this.camera)
    else this.currentWorld().updateWhilePaused?.(dt, this.camera)
    this.renderer.autoClear = true
    this.renderer.render(this.scene, this.camera)
    if (this.transition) {
      this.overlayMaterial.uniforms.uProgress.value = this.transition.elapsed / this.transition.duration
      this.renderer.autoClear = false
      this.renderer.clearDepth()
      this.renderer.render(this.overlayScene, this.overlayCamera)
      this.renderer.autoClear = true
    }
    if (this.current === 'botopia' && Math.abs(this.simulation.construction - this.lastConstruction) > 0.015) this.emit()
    if (this.current === 'botopia' && this.worlds.botopia instanceof Botopia) {
      const botopia = this.worlds.botopia
      if (botopia.takeCelebrationFlag()) this.callbacks.onAnnouncement('The new workshop is complete. The settlement pauses to celebrate.')
      const night = botopia.getDaylight() < 0.5
      if (night !== this.lastNight) {
        this.lastNight = night
        this.emit()
      }
    }
    this.proximityClock += dt
    if (this.proximityClock > 0.15 && !this.transition) {
      this.proximityClock = 0
      const hint = this.currentWorld().getProximityHint(this.camera)
      if (hint !== this.lastProximityHint) {
        this.lastProximityHint = hint
        this.emit()
      }
    }
    this.frameId = requestAnimationFrame(this.frame)
    this.schedulePrewarm()
  }

  private updateTransition(dt: number): void {
    const transition = this.transition
    if (!transition) return
    const step = this.transitionMachine.advance(dt)
    transition.elapsed = this.transitionMachine.elapsed
    const t = step.progress
    if (t < 0.55) {
      const approachT = easeInOut(t / 0.55)
      if (!this.reducedMotion) {
        this.camera.position.lerpVectors(transition.startPosition, transition.approachPosition, approachT)
        this.camera.lookAt(transition.portal.anchor)
      }
    } else {
      if (step.switchedNow) {
        transition.switched = true
        this.worlds[transition.from]?.exit()
        this.current = transition.to
        const destination = this.ensureWorld(transition.to)
        this.enterWorld(destination, this.reducedMotion ? transition.finalPose : transition.entryPose)
        this.setBackground(this.current)
        this.audio.setWorld(this.current)
        this.overlayMaterial.uniforms.uOrigin.value.set(0.5, 0.5)
        this.callbacks.onAnnouncement(`${this.worldName(this.current)}. ${HINTS[this.current]}`)
        this.emit()
      }
      const destination = this.currentWorld()
      if (!this.reducedMotion) {
        if (t < 0.72) {
          destination.setPose(transition.entryPose, this.camera)
        } else {
          const arrivalT = easeInOut(clamp((t - 0.72) / 0.28, 0, 1))
          destination.setPose(this.lerpPose(transition.entryPose, transition.finalPose, arrivalT), this.camera)
        }
      }
    }
    if (step.complete) {
      const destination = this.currentWorld()
      destination.setPose(transition.finalPose, this.camera)
      this.transition = null
      this.transitionMachine.reset()
      this.overlayMaterial.uniforms.uProgress.value = 0
      this.arrivalId += 1
      this.lastProximityHint = ''
      this.emit()
      this.schedulePrewarm()
    }
  }

  private entryPoseFor(to: WorldId, portal: PortalDescriptor): WorldPose {
    if (to === 'abyss') {
      if (portal.id === 'observatory') return { position: [0, 0, 5], target: [0, 0, 0], zoom: 92, center: [-0.814, 0.1735] }
      return { ...ENTRY_POSES.abyss, zoom: 88, center: [-0.8115, 0.1732] }
    }
    return { ...ENTRY_POSES[to] }
  }

  private lerpPose(a: WorldPose, b: WorldPose, t: number): WorldPose {
    const pose: WorldPose = {
      position: [lerp(a.position[0], b.position[0], t), lerp(a.position[1], b.position[1], t), lerp(a.position[2], b.position[2], t)],
      target: [lerp(a.target[0], b.target[0], t), lerp(a.target[1], b.target[1], t), lerp(a.target[2], b.target[2], t)],
    }
    if (a.zoom !== undefined || b.zoom !== undefined) {
      const az = a.zoom ?? b.zoom ?? 1
      const bz = b.zoom ?? a.zoom ?? 1
      pose.zoom = lerp(az, bz, t)
    }
    if (a.center || b.center) {
      const ac = a.center ?? b.center ?? [0, 0]
      const bc = b.center ?? a.center ?? [0, 0]
      pose.center = [lerp(ac[0], bc[0], t), lerp(ac[1], bc[1], t)]
    }
    return pose
  }

  private handleTap(x: number, y: number): void {
    if (this.transition) return
    const rect = this.canvas.getBoundingClientRect()
    const interaction = this.currentWorld().hitTest(screenRay(x, y, rect, this.camera))
    if (!interaction) {
      if (this.current === 'morph' && this.worlds.morph instanceof Morph) {
        const frozen = this.worlds.morph.toggleFreeze()
        this.callbacks.onAnnouncement(frozen ? 'The forms are held in stillness.' : 'The forms are moving again.')
      }
      return
    }
    this.handleInteraction(interaction)
  }

  private handleInteraction(interaction: Interaction): void {
    if (interaction.kind === 'portal') this.activatePortal(interaction.portal.id)
    else if (interaction.kind === 'bot') {
      this.discovery = null
      this.selectedBot = interaction.id
      this.callbacks.onBot(interaction.id)
      const botopia = this.worlds.botopia
      if (botopia instanceof Botopia) botopia.greetBot(interaction.id)
      const bot = this.simulation.getBot(interaction.id)
      if (this.followingBot !== null) {
        this.followingBot = interaction.id
        const world = this.worlds.botopia
        if (world instanceof Botopia) world.followBot(interaction.id)
        if (bot) this.callbacks.onAnnouncement(`Following ${bot.name}.`)
      } else if (bot) this.callbacks.onAnnouncement(`${bot.name}, ${bot.state}, energy ${Math.round(bot.energy)} percent.`)
      this.emit()
    } else if (interaction.kind === 'resource') {
      this.simulation.replenishResource(interaction.id)
      this.callbacks.onAnnouncement('The resource patch has been replenished.')
    } else if (interaction.kind === 'charger') {
      this.simulation.boostCharger()
      this.callbacks.onAnnouncement('The charging pad is glowing brighter.')
    } else if (interaction.kind === 'freeze') {
      const world = this.currentWorld()
      if (world instanceof Morph) world.toggleFreeze()
      this.lastProximityHint = ''
    } else if (interaction.kind === 'focus') {
      this.focusOn(interaction.id)
    } else if (interaction.kind === 'inspect') {
      this.discovery = { id: interaction.id, title: interaction.title, body: interaction.body }
      this.callbacks.onAnnouncement(`${interaction.title}. ${interaction.body}`)
      this.emit()
    }
  }

  private focusOn(id: string): void {
    if (this.current === 'morph') {
      const world = this.currentWorld()
      if (!(world instanceof Morph)) return
      const label = world.focusOn(id)
      if (!label) return
      const sculpture = world.getSculpture(id)
      this.selectedBot = null
      this.callbacks.onBot(null)
      this.discovery = sculpture ? { id: `focus-${sculpture.id}`, title: sculpture.name, body: sculpture.description } : null
      this.callbacks.onAnnouncement(`Focusing on ${label}.`)
      this.lastProximityHint = ''
      this.emit()
      return
    }
    const world = this.worlds.botopia
    if (!(world instanceof Botopia)) return
    if (this.followingBot !== null) this.stopFollowing(false)
    const key = id.startsWith('garden') ? 'gardens' : id
    const label = world.focusOn(key)
    if (!label) return
    this.selectedBot = null
    this.callbacks.onBot(null)
    const info = FOCUS_INFO[key]
    this.discovery = info ? { id: `focus-${key}`, title: info.title, body: info.body } : null
    this.callbacks.onAnnouncement(`Focusing on ${label}.`)
    this.lastProximityHint = ''
    this.emit()
  }

  private handleHover(x: number, y: number): void {
    const world = this.currentWorld()
    if (x < 0 || this.transition) {
      this.canvas.style.cursor = 'grab'
      if (world instanceof Morph) world.setPointer(0, 0)
      return
    }
    const hit = world.hitTest(screenRay(x, y, this.canvas.getBoundingClientRect(), this.camera))
    this.canvas.style.cursor = hit ? 'pointer' : 'grab'
    if (world instanceof Morph) world.setPointer((x / this.canvas.clientWidth) * 2 - 1, (y / this.canvas.clientHeight) * 2 - 1)
  }

  activatePortal(id: PortalId): void {
    if (this.transition) return
    const world = this.currentWorld()
    const portal = world.portals.find((item) => item.id === id)
    if (!portal) return
    this.history.push({ world: this.current, pose: world.getPose() })
    if (this.history.length > 8) this.history.shift()
    this.beginTransition(portal, portal.target, false)
  }

  private beginTransition(portal: PortalDescriptor, to: WorldId, reverse: boolean, restorePose?: WorldPose): void {
    const duration = this.reducedMotion ? 0.72 : TRANSITION_DURATION
    if (this.transition || !this.transitionMachine.begin(portal.id, duration)) return
    const startPosition = this.camera.position.clone()
    const startTarget = new THREE.Vector3(...this.currentWorld().getPose().target)
    const direction = startPosition.clone().sub(portal.anchor).normalize()
    const approachPosition = portal.anchor.clone().add(direction.multiplyScalar(APPROACH_DISTANCE[portal.id]))
    const destination = this.ensureWorld(to)
    if (!this.warmed.has(to)) this.prewarmWorld(to)
    this.enterWorld(destination, restorePose)
    const finalPose = destination.getPose()
    destination.root.visible = false
    this.camera.fov = 45
    this.camera.updateProjectionMatrix()
    this.camera.position.copy(startPosition)
    this.camera.lookAt(startTarget)
    const entryPose = this.entryPoseFor(to, portal)
    const secondary = { crystal: '#ffe9ba', sculpture: '#9ad6cf', lens: '#f0d58f', aperture: '#e8c27a', core: '#fff0c0' }[portal.motif]
    const projected = portal.anchor.clone().project(this.camera)
    this.overlayMaterial.uniforms.uOrigin.value.set(clamp(projected.x * 0.5 + 0.5, 0, 1), clamp(projected.y * 0.5 + 0.5, 0, 1))
    this.overlayMaterial.uniforms.uColor.value.set(portal.color)
    this.overlayMaterial.uniforms.uColor2.value.set(secondary)
    this.overlayMaterial.uniforms.uAspect.value = this.camera.aspect
    this.overlayMaterial.uniforms.uReduced.value = this.reducedMotion ? 1 : 0
    this.transition = { portal, from: this.current, to, elapsed: 0, duration, switched: false, reverse, restorePose, startPosition, startTarget, approachPosition, entryPose, finalPose }
    if (this.followingBot !== null) {
      const botopia = this.worlds.botopia
      if (botopia instanceof Botopia) botopia.stopFollowing()
      this.followingBot = null
    }
    this.discovery = null
    this.lastProximityHint = ''
    this.selectedBot = null
    this.callbacks.onBot(null)
    destination.root.visible = false
    this.emit()
  }

  goBack(): void {
    if (this.transition) return
    const previous = this.history.pop()
    if (!previous) {
      this.callbacks.onAnnouncement('You are at the beginning of the loop.')
      return
    }
    const currentWorld = this.currentWorld()
    const targetWorld = this.ensureWorld(previous.world)
    const portal = currentWorld.portals.find((item) => item.target === previous.world) ?? targetWorld.portals.find((item) => item.target === this.current && PORTAL_GRAPH[item.id].from === previous.world)
    if (!portal) return
    this.beginTransition(portal, previous.world, true, previous.pose)
  }

  restart(): void {
    if (this.transition) return
    this.disposeWorld(this.current)
    this.history = []
    this.current = 'cosmos'
    this.enterWorld(this.ensureWorld('cosmos'))
    this.warmed.add('cosmos')
    this.setBackground('cosmos')
    this.audio.setWorld('cosmos')
    this.followingBot = null
    this.discovery = null
    this.lastProximityHint = ''
    this.arrivalId += 1
    this.selectedBot = null
    this.callbacks.onBot(null)
    this.callbacks.onAnnouncement('Cosmos. A new beginning within the same infinite loop.')
    this.emit()
    this.schedulePrewarm()
  }

  togglePause(): void {
    this.paused = !this.paused
    this.audio.setPaused(this.paused)
    this.callbacks.onAnnouncement(this.paused ? 'The installation is paused.' : 'The installation is flowing again.')
    this.emit()
  }

  setReducedMotion(value: boolean): void {
    this.reducedMotion = value
    Object.values(this.worlds).forEach((world) => world?.setReducedMotion(value))
    this.emit()
  }

  async toggleSound(): Promise<void> {
    this.sound = await this.audio.toggle()
    this.emit()
  }

  toggleDaylight(): void {
    const world = this.worlds.botopia
    if (!(world instanceof Botopia)) return
    const night = world.toggleDaylight()
    this.lastNight = night
    this.callbacks.onAnnouncement(night ? 'Dusk settles over Botopia. Windows and lamps warm the streets.' : 'Daylight returns to Botopia.')
    this.emit()
  }

  activateInteractable(id: string): void {
    if (id.startsWith('bot-')) this.handleInteraction({ kind: 'bot', id: Number(id.slice(4)) })
    else if (id.startsWith('resource-')) this.handleInteraction({ kind: 'resource', id: Number(id.slice(9)) })
    else if (id === 'charger') this.handleInteraction({ kind: 'charger' })
    else if (id.startsWith('focus-')) this.focusOn(id.slice(6))
    else if (id.startsWith('region-')) {
      const index = Number(id.slice(7))
      const world = this.currentWorld()
      if (world instanceof Abyss) {
        const region = world.getRegion(index)
        if (region) {
          world.driftToRegion(index)
          this.discovery = { id: `region-${region.id}`, title: region.name, body: region.description }
          this.callbacks.onAnnouncement(`${region.name}. ${region.description}`)
          this.emit()
        }
      }
    } else if (id.startsWith('poi-')) {
      const index = Number(id.slice(4))
      const world = this.currentWorld()
      if (world instanceof Cosmos) {
        const poi = COSMOS_POIS[index]
        if (poi) {
          world.lookTowardPoi(index)
          this.discovery = { id: `poi-${poi.id}`, title: poi.title, body: poi.body }
          this.callbacks.onAnnouncement(`${poi.title}. ${poi.body}`)
          this.emit()
        }
      }
    } else this.activatePortal(id as PortalId)
  }

  followBot(id: number): void {
    if (this.current !== 'botopia') return
    const world = this.worlds.botopia
    if (!(world instanceof Botopia)) return
    const bot = this.simulation.getBot(id)
    if (!bot) return
    this.discovery = null
    this.selectedBot = id
    this.followingBot = id
    world.followBot(id)
    world.greetBot(id)
    this.callbacks.onBot(id)
    this.callbacks.onAnnouncement(`Following ${bot.name}. Press Escape or Stop following to release.`)
    this.emit()
  }

  stopFollowing(announce = true): void {
    if (this.followingBot === null) return
    const world = this.worlds.botopia
    if (world instanceof Botopia) world.stopFollowing()
    this.followingBot = null
    if (announce) this.callbacks.onAnnouncement('Released the bot. The camera stays where it is.')
    this.emit()
  }

  dismissBot(): void {
    if (this.followingBot !== null) this.stopFollowing(false)
    this.selectedBot = null
    this.callbacks.onBot(null)
    this.emit()
  }

  dismissDiscovery(): void {
    this.discovery = null
    this.emit()
  }

  getBotDetails(id: number): { name: string; role: string; state: string; energy: number; cargo: number; context: string } | null {
    const bot = this.simulation.getBot(id)
    if (!bot) return null
    const roleText = bot.role === 'builder' ? 'Builder · raises the new workshop with every delivery' : bot.role === 'forager' ? 'Forager · gathers moss, amber and violet from the patches' : 'Courier · keeps the depot stocked'
    const stateText = bot.state === 'gather' ? 'Currently gathering at a resource patch.' : bot.state === 'seek' ? 'Walking to a resource patch.' : bot.state === 'deliver' ? (bot.role === 'builder' ? 'Carrying materials to the new workshop.' : 'Carrying a load back to the depot.') : bot.state === 'recharge' ? 'Recharging at the glowing pad.' : 'Waiting near the depot for the next task.'
    return { name: bot.name, role: bot.role, state: bot.state, energy: bot.energy, cargo: bot.cargo, context: `${roleText}. ${stateText}` }
  }

  getSimulation(): BotopiaSimulation | null {
    return this.simulation
  }

  getState(): ExperienceState {
    return this.state()
  }

  private state(): ExperienceState {
    const world = this.currentWorld()
    const interactables: ExperienceState['interactables'] = world.portals.map((portal) => ({ id: portal.id, label: portal.shortLabel, kind: 'portal' }))
    if (this.current === 'cosmos') {
      COSMOS_POIS.forEach((poi, index) => interactables.push({ id: `poi-${index}`, label: poi.prompt, kind: 'poi' }))
    } else if (this.current === 'botopia') {
      BOTOPIA_FOCUS_ITEMS.forEach((item) => interactables.push({ id: item.id, label: item.label, kind: 'focus' }))
      this.simulation.bots.forEach((bot) => interactables.push({ id: `bot-${bot.id}`, label: `Inspect ${bot.name}`, kind: 'bot' }))
      this.simulation.resources.forEach((resource) => interactables.push({ id: `resource-${resource.id}`, label: `Replenish ${['moss', 'amber', 'violet'][resource.id]} patch`, kind: 'resource' }))
      interactables.push({ id: 'charger', label: 'Boost charging pad', kind: 'charger' })
    } else if (this.current === 'morph') {
      MORPH_SCULPTURES.forEach((sculpture) => interactables.push({ id: `focus-${sculpture.id}`, label: sculpture.prompt, kind: 'focus' }))
    } else if (this.current === 'abyss') {
      ABYSS_REGIONS.forEach((region, index) => interactables.push({ id: `region-${index}`, label: `Drift to ${region.name}`, kind: 'region' }))
    }
    const botopia = this.worlds.botopia
    const daylight = botopia instanceof Botopia ? botopia.getDaylight() : 1
    return { world: this.current, transitioning: Boolean(this.transition), paused: this.paused, reducedMotion: this.reducedMotion, sound: this.sound, hint: HINTS[this.current], selectedBot: this.selectedBot, followingBot: this.followingBot, discovery: this.discovery, proximityHint: this.lastProximityHint, arrivalId: this.arrivalId, daylight, interactables, construction: this.simulation.construction, botCount: 10 }
  }

  private emit(): void {
    this.lastConstruction = this.simulation.construction
    this.callbacks.onState(this.state())
  }

  private setBackground(world: WorldId): void {
    this.scene.background = new THREE.Color(BACKGROUNDS[world])
    this.renderer.toneMappingExposure = EXPOSURES[world]
    this.scene.fog = world === 'botopia' ? new THREE.Fog(BACKGROUNDS[world], 18, 42) : world === 'morph' ? new THREE.Fog('#b9b3a8', 32, 70) : null
  }

  private worldName(world: WorldId): string {
    return world[0].toUpperCase() + world.slice(1)
  }

  private resize = (): void => {
    const width = window.innerWidth
    const height = window.innerHeight
    this.camera.aspect = width / Math.max(1, height)
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height, false)
    this.overlayMaterial.uniforms.uAspect.value = this.camera.aspect
    Object.values(this.worlds).forEach((world) => world?.resize(width, height))
  }

  private keydown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      if (this.followingBot !== null) this.stopFollowing()
      else this.goBack()
      return
    }
    const interactive = event.target instanceof HTMLElement && ['BUTTON', 'A', 'INPUT'].includes(event.target.tagName)
    if (interactive && (event.key === 'Enter' || event.key === ' ')) return
    if (this.transition) return
    const world = this.currentWorld()
    if (event.key === 'Enter') { const first = world.portals[0]; if (first) this.activatePortal(first.id); return }
    if (event.key === ' ' && world instanceof Morph) { event.preventDefault(); world.toggleFreeze(); return }
    if (['q', 'Q', 'PageDown'].includes(event.key)) { world.move(-1.8, this.camera); return }
    if (['e', 'E', 'PageUp'].includes(event.key)) { world.move(1.8, this.camera); return }
    const amount = 8
    if (event.shiftKey && event.key === 'ArrowLeft') world.pan(-18, 0, this.camera)
    else if (event.shiftKey && event.key === 'ArrowRight') world.pan(18, 0, this.camera)
    else if (event.shiftKey && event.key === 'ArrowUp') world.move(1.4, this.camera)
    else if (event.shiftKey && event.key === 'ArrowDown') world.move(-1.4, this.camera)
    else if (['ArrowLeft', 'a', 'A'].includes(event.key)) world.drag(-amount, 0, this.camera)
    else if (['ArrowRight', 'd', 'D'].includes(event.key)) world.drag(amount, 0, this.camera)
    else if (['ArrowUp', 'w', 'W'].includes(event.key)) world.drag(0, -amount, this.camera)
    else if (['ArrowDown', 's', 'S'].includes(event.key)) world.drag(0, amount, this.camera)
    else if (event.key === '+' || event.key === '=') world.zoom(-100, window.innerWidth / 2, window.innerHeight / 2, this.camera)
    else if (event.key === '-') world.zoom(100, window.innerWidth / 2, window.innerHeight / 2, this.camera)
  }

  private visibility = (): void => {
    if (document.hidden) {
      cancelAnimationFrame(this.frameId)
      this.audio.setPaused(true)
    } else {
      this.lastTime = 0
      this.audio.setPaused(this.paused)
      this.frameId = requestAnimationFrame(this.frame)
    }
  }

  private contextLost = (event: Event): void => {
    event.preventDefault()
    cancelAnimationFrame(this.frameId)
    this.callbacks.onError('The graphics context was interrupted. Retry to reopen the installation.')
  }

  dispose(): void {
    this.disposed = true
    cancelAnimationFrame(this.frameId)
    if (this.prewarmHandle !== null) {
      const cancelIdle = (window as typeof window & { cancelIdleCallback?: (handle: number) => void }).cancelIdleCallback
      if (cancelIdle) cancelIdle(this.prewarmHandle)
      else window.clearTimeout(this.prewarmHandle)
      this.prewarmHandle = null
    }
    this.prewarmQueue = []
    this.input.dispose()
    window.removeEventListener('resize', this.resize)
    window.removeEventListener('keydown', this.keydown)
    document.removeEventListener('visibilitychange', this.visibility)
    this.canvas.removeEventListener('webglcontextlost', this.contextLost)
    Object.values(this.worlds).forEach((world) => world?.dispose())
    this.overlayMaterial.dispose()
    this.renderer.dispose()
    this.audio.stop()
  }
}
