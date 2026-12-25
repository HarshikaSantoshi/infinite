import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { BaseWorld } from '../engine/BaseWorld'
import { SeededRandom, clamp, easeInOut } from '../engine/random'
import { isOnScreen } from '../engine/math'
import { emissive, makeGlow, standard } from '../engine/visuals'
import { BotopiaSimulation, CHARGER, CONSTRUCTION, gridToWorld, type Bot } from '../simulation/BotopiaSimulation'

interface BotVisual {
  group: THREE.Group
  cargo: THREE.Group
  indicator: THREE.Mesh
  beacon: THREE.Mesh
  arms: THREE.Group[]
  wheels: THREE.Group[]
  head: THREE.Mesh
  greet: number
}

const backdropVertex = `varying vec3 vDir;void main(){vDir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const backdropFragment = `
uniform float uDaylight;
varying vec3 vDir;
void main(){
  vec3 d=normalize(vDir);
  float h=d.y*.5+.5;
  vec3 low=mix(vec3(.075,.09,.15),vec3(.24,.29,.25),uDaylight);
  vec3 mid=mix(vec3(.028,.045,.085),vec3(.115,.19,.2),uDaylight);
  vec3 high=mix(vec3(.008,.014,.04),vec3(.032,.078,.092),uDaylight);
  vec3 col=mix(low,mid,smoothstep(.05,.5,h));
  col=mix(col,high,smoothstep(.42,.95,h));
  float glow=exp(-pow((h-.2)*4.2,2.))*exp(-pow(d.x*2.0,2.));
  col+=mix(vec3(.42,.27,.15),vec3(.34,.26,.16),uDaylight)*glow*mix(.42,.25,uDaylight);
  float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  col+=(n-.5)*.006;
  gl_FragColor=vec4(col,1.);
}
`

function box(width: number, height: number, depth: number, material: THREE.Material, radius = 0.06): THREE.Mesh {
  return new THREE.Mesh(new RoundedBoxGeometry(width, height, depth, 2, Math.min(radius, width / 3, height / 3, depth / 3)), material)
}

interface FocusConfig {
  id: string
  label: string
  target: [number, number, number]
  distance: number
  yaw: number
  pitch: number
}

const FOCUS_CONFIGS: FocusConfig[] = [
  { id: 'depot', label: 'Focus the depot', target: [0, 0.85, 0], distance: 4.6, yaw: 0.72, pitch: 0.48 },
  { id: 'garden-0', label: 'Focus the west garden', target: [-3.5, 0.45, 2.55], distance: 3.5, yaw: -0.65, pitch: 0.45 },
  { id: 'garden-1', label: 'Focus the garden beds', target: [3.65, 0.45, -2.45], distance: 3.6, yaw: 0.7, pitch: 0.45 },
  { id: 'garden-2', label: 'Focus the south garden', target: [-0.15, 0.45, -3.75], distance: 3.4, yaw: 0.1, pitch: 0.42 },
  { id: 'solar', label: 'Focus the solar array', target: [-3.45, 0.6, -2.55], distance: 3.5, yaw: -0.85, pitch: 0.38 },
  { id: 'construction', label: 'Focus the new workshop', target: [1.16, 0.65, 1.74], distance: 4.0, yaw: 0.35, pitch: 0.42 },
]

export const BOTOPIA_FOCUS_ITEMS = [
  { id: 'focus-depot', label: 'Focus the depot' },
  { id: 'focus-gardens', label: 'Focus the garden beds' },
  { id: 'focus-solar', label: 'Focus the solar array' },
  { id: 'focus-construction', label: 'Focus the new workshop' },
]

export class Botopia extends BaseWorld {
  id = 'botopia' as const
  readonly simulation: BotopiaSimulation
  private botVisuals = new Map<number, BotVisual>()
  private constructionFoundation?: THREE.Mesh
  private constructionWalls?: THREE.Mesh
  private constructionRoof?: THREE.Mesh
  private workshopSculpture?: THREE.Group
  private observatoryLens?: THREE.Group
  private sky?: THREE.Mesh
  private random: SeededRandom
  private resourceVisuals: THREE.Group[] = []
  private chargerGlow?: THREE.Mesh
  private chargerIndicators: THREE.Mesh[] = []
  private mobileComposition = false
  private hemiLight!: THREE.HemisphereLight
  private sunLight!: THREE.DirectionalLight
  private coolLight!: THREE.DirectionalLight
  private rimLight!: THREE.PointLight
  private backdropMaterial!: THREE.ShaderMaterial
  private windowMaterials: THREE.MeshStandardMaterial[] = []
  private lampMaterial?: THREE.MeshStandardMaterial
  private lampGlows: THREE.Mesh[] = []
  private workshopGear?: THREE.Group
  private celebrationGroup?: THREE.Group
  private celebrationMaterials: THREE.MeshBasicMaterial[] = []
  private celebrationTime = 0
  private celebrationActive = false
  private celebrationAnnounced = false
  private cycleTime = 0
  private readonly cycleDuration = 160
  private followBotId: number | null = null
  private focusTween: { fromTarget: THREE.Vector3; toTarget: THREE.Vector3; fromYaw: number; toYaw: number; fromPitch: number; toPitch: number; fromDistance: number; toDistance: number; elapsed: number; duration: number } | null = null

  constructor(simulation = new BotopiaSimulation(25)) {
    super()
    this.simulation = simulation
    this.random = new SeededRandom(125)
    this.minDistance = 3.4
    this.maxDistance = 18
    this.minPitch = 0.08
    this.maxPitch = 1.08
    this.panRadius = 5.5
    this.panCenter.set(0, 0.3, 0)
    this.setDefaultPose({ position: [7.6, 7.5, 10.5], target: [0, 0.3, 0] })
    this.buildBackdrop()
    this.buildIsland()
    this.buildSettlement()
    this.buildPortals()
    this.buildBots()
    this.hemiLight = new THREE.HemisphereLight('#ffe4b5', '#183033', 1.75)
    this.root.add(this.hemiLight)
    this.sunLight = new THREE.DirectionalLight('#ffe0ac', 3.25)
    this.sunLight.position.set(-5, 10, 7)
    this.sunLight.castShadow = true
    this.sunLight.shadow.mapSize.set(1024, 1024)
    this.sunLight.shadow.camera.left = -8
    this.sunLight.shadow.camera.right = 8
    this.sunLight.shadow.camera.top = 8
    this.sunLight.shadow.camera.bottom = -8
    this.root.add(this.sunLight)
    this.coolLight = new THREE.DirectionalLight('#7cc9c3', 1.15)
    this.coolLight.position.set(5, 4, -6)
    this.root.add(this.coolLight)
    this.rimLight = new THREE.PointLight('#77c5b1', 7, 12, 2)
    this.rimLight.position.set(-4, 3, -3)
    this.root.add(this.rimLight)
    this.updateDaylight()
    this.root.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (mesh.isMesh && mesh !== this.sky) {
        mesh.castShadow = true
        mesh.receiveShadow = true
      }
    })
  }

  private buildBackdrop(): void {
    this.backdropMaterial = new THREE.ShaderMaterial({ uniforms: { uDaylight: { value: 1 } }, vertexShader: backdropVertex, fragmentShader: backdropFragment, side: THREE.BackSide, depthWrite: false })
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(55, 32, 16), this.backdropMaterial)
    this.sky.renderOrder = -10
    this.root.add(this.sky)
  }

  private reservedForTrees(x: number, z: number): boolean {
    const zones: [number, number, number][] = [
      [-3.5, 2.55, 1.35], [3.65, -2.45, 1.35], [-0.15, -3.75, 1.35], [-3.45, -2.55, 1.4],
      [0, 0, 1.5], [-2.15, 0.65, 1.45], [2.05, -1.35, 1.55], [-1.1, -2.2, 1.15], [3.25, 2.55, 1.1],
      [-3.1, -1.4, 1.1], [3.2, 1.3, 1.15], [-2.32, -1.74, 0.9], [2.32, 1.16, 0.9], [-1.16, 2.9, 0.9],
      [2.32, -1.74, 1.05], [1.16, 1.74, 1.25],
    ]
    return zones.some(([cx, cz, radius]) => Math.hypot(x - cx, z - cz) < radius)
  }

  private buildIsland(): void {
    const rimSoil = standard('#76876f', 0.95)
    const midSoil = standard('#5e7367', 0.97)
    const deepSoil = standard('#4a615d', 1)
    const underside = standard('#3b5354', 1)
    const top = standard('#a9b087', 0.9)
    const grassPatches = ['#9aa77e', '#b1b18a', '#8fa184', '#a2ad86']
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(5.7, 48), new THREE.MeshBasicMaterial({ color: '#101f26', transparent: true, opacity: 0.35, depthWrite: false }))
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = -2.82
    this.root.add(shadow)
    const layers: [number, number, number, number, THREE.Material][] = [
      [5.1, 5.02, 0.22, -0.02, rimSoil],
      [5.0, 4.55, 0.44, -0.32, midSoil],
      [4.55, 3.7, 0.42, -0.72, deepSoil],
    ]
    for (const [topR, bottomR, height, y, material] of layers) {
      const layer = new THREE.Mesh(new THREE.CylinderGeometry(topR, bottomR, height, 18), material)
      layer.position.y = y
      layer.rotation.y = 0.08
      this.root.add(layer)
    }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(5.06, 5.06, 0.16, 18), top)
    cap.position.y = 0.09
    cap.rotation.y = 0.08
    this.root.add(cap)
    const lower = new THREE.Mesh(new THREE.ConeGeometry(3.7, 2.0, 14), underside)
    lower.position.y = -1.75
    lower.rotation.y = 0.2
    this.root.add(lower)
    const rockMaterial = standard('#49615f', 1)
    for (let i = 0; i < 8; i += 1) {
      const angle = i * 0.83 + 0.2
      const radius = 1.0 + (i % 3) * 0.72
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24 + (i % 3) * 0.1, 0), rockMaterial)
      rock.position.set(Math.cos(angle) * radius, -1.0 - (i % 4) * 0.26, Math.sin(angle) * radius)
      rock.scale.set(1, 0.75 + (i % 2) * 0.35, 1)
      rock.rotation.set(i * 0.7, i * 1.1, i * 0.3)
      this.root.add(rock)
    }
    for (let i = 0; i < 18; i += 1) {
      const angle = i / 18 * Math.PI * 2 + 0.12
      const radius = 4.95 + (i % 3) * 0.045
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09 + (i % 3) * 0.035, 0), standard(i % 2 ? '#87937d' : '#6f816f', 1))
      stone.position.set(Math.cos(angle) * radius, 0.0 + (i % 2) * 0.03, Math.sin(angle) * radius)
      stone.scale.y = 0.6
      this.root.add(stone)
    }
    for (let i = 0; i < 11; i += 1) {
      const angle = this.random.range(0, Math.PI * 2)
      const radius = this.random.range(1.4, 3.35)
      const patch = new THREE.Mesh(new THREE.CircleGeometry(1, 7), standard(grassPatches[i % grassPatches.length], 0.96))
      patch.rotation.x = -Math.PI / 2
      patch.rotation.z = this.random.range(0, Math.PI)
      patch.scale.set(this.random.range(0.8, 1.25), this.random.range(0.35, 0.62), 1)
      patch.position.set(Math.cos(angle) * radius, 0.176 + (i % 3) * 0.002, Math.sin(angle) * radius)
      this.root.add(patch)
    }
    this.buildPaths()
    let planted = 0
    for (let attempt = 0; attempt < 160 && planted < 22; attempt += 1) {
      const angle = this.random.range(0, Math.PI * 2)
      const radius = this.random.range(3.35, 4.82)
      const x = Math.cos(angle) * radius
      const z = Math.sin(angle) * radius
      if (this.reservedForTrees(x, z)) continue
      this.addTree(x, z, this.random.range(0.66, 1.02))
      planted += 1
    }
    for (let i = 0; i < 16; i += 1) {
      const angle = this.random.range(0, Math.PI * 2)
      const radius = this.random.range(2.8, 4.7)
      const x = Math.cos(angle) * radius
      const z = Math.sin(angle) * radius
      if (this.reservedForTrees(x, z)) continue
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(this.random.range(0.05, 0.12), 0), standard('#7d8d79', 1))
      stone.position.set(x, 0.2, z)
      stone.scale.y = 0.55
      this.root.add(stone)
    }
  }

  private buildPaths(): void {
    const curbMaterial = standard('#72816c', 1)
    const pathMaterial = standard('#d9c69a', 1)
    const routes: [number, number][][] = [
      [[-3.7, 2.35], [-2.05, 1.05], [-0.65, 0.25], [0, 0]],
      [[0, 0], [1.0, -0.55], [2.05, -1.35]],
      [[0, 0], [0.55, 1.0], [1.16, 1.74]],
      [[0, 0], [1.1, -0.75], [2.32, -1.74]],
      [[0, 0], [-1.2, -0.8], [-2.32, -1.74]],
      [[0, 0], [0.9, 0.55], [2.32, 1.16]],
      [[0, 0], [-0.45, 1.2], [-1.16, 2.9]],
      [[-1.6, 0.45], [-2.15, 0.65]],
    ]
    for (const route of routes) {
      const curve = new THREE.CatmullRomCurve3(route.map(([x, z]) => new THREE.Vector3(x, 0.225, z)))
      const curb = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.19, 6, false), curbMaterial)
      curb.scale.y = 0.1
      curb.position.y = 0.225 * 0.9
      this.root.add(curb)
      const path = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.135, 6, false), pathMaterial)
      path.scale.y = 0.11
      path.position.y = 0.225 * 0.89 + 0.012
      this.root.add(path)
    }
    const cobbleMatrices: THREE.Matrix4[] = []
    const cobbleColors: THREE.Color[] = []
    const dummy = new THREE.Object3D()
    const colors = [new THREE.Color('#9aa18d'), new THREE.Color('#c4b896'), new THREE.Color('#7f8e7e')]
    for (const route of routes) {
      const curve = new THREE.CatmullRomCurve3(route.map(([x, z]) => new THREE.Vector3(x, 0.19, z)))
      const samples = Math.min(16, Math.max(8, Math.floor(curve.getLength() / 0.34)))
      for (let i = 0; i <= samples; i += 1) {
        const t = i / samples
        const point = curve.getPointAt(t)
        const tangent = curve.getTangentAt(t)
        const nx = -tangent.z
        const nz = tangent.x
        for (const side of [-1, 1]) {
          if ((i + (side > 0 ? 1 : 0)) % 2 === 1 && side > 0) continue
          dummy.position.set(point.x + nx * 0.215 * side, 0.188 + (i % 2) * 0.008, point.z + nz * 0.215 * side)
          dummy.rotation.set(0, Math.atan2(nx, nz) + (i % 3) * 0.3, 0)
          const scale = 0.75 + ((i * 7 + (side > 0 ? 3 : 0)) % 5) * 0.08
          dummy.scale.set(scale, 1, scale)
          dummy.updateMatrix()
          cobbleMatrices.push(dummy.matrix.clone())
          cobbleColors.push(colors[(i + (side > 0 ? 1 : 0)) % colors.length])
        }
      }
    }
    const cobbleMesh = new THREE.InstancedMesh(new RoundedBoxGeometry(0.115, 0.035, 0.08, 1, 0.012), standard('#ffffff', 0.95), cobbleMatrices.length)
    cobbleMatrices.forEach((matrix, index) => {
      cobbleMesh.setMatrixAt(index, matrix)
      cobbleMesh.setColorAt(index, cobbleColors[index])
    })
    cobbleMesh.instanceMatrix.needsUpdate = true
    if (cobbleMesh.instanceColor) cobbleMesh.instanceColor.needsUpdate = true
    this.root.add(cobbleMesh)
  }

  private addTree(x: number, z: number, scale: number): void {
    const tree = new THREE.Group()
    tree.position.set(x, 0.2, z)
    tree.scale.setScalar(scale)
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.12, 0.65, 7), standard('#765b48', 1))
    trunk.position.y = 0.35
    tree.add(trunk)
    const leafMaterial = standard(this.random.pick(['#557c6b', '#6f9072', '#829b72', '#466c64']), 0.92)
    const lower = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48, 1), leafMaterial)
    lower.position.y = 0.82
    lower.scale.set(1, 1.15, 0.9)
    tree.add(lower)
    const upper = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), leafMaterial)
    upper.position.set(0.12, 1.18, 0.02)
    tree.add(upper)
    this.root.add(tree)
  }

  private addWindows(group: THREE.Group, material: THREE.Material, frameMaterial: THREE.Material, y: number, z: number): void {
    for (const x of [-0.32, 0.32]) {
      const frame = box(0.25, 0.28, 0.045, frameMaterial, 0.025)
      frame.position.set(x, y, z)
      group.add(frame)
      const window = box(0.17, 0.2, 0.055, material, 0.02)
      window.position.set(x, y, z + 0.012)
      group.add(window)
      const barV = box(0.018, 0.2, 0.062, frameMaterial, 0.006)
      barV.position.set(x, y, z + 0.018)
      group.add(barV)
      const barH = box(0.17, 0.018, 0.062, frameMaterial, 0.006)
      barH.position.set(x, y, z + 0.018)
      group.add(barH)
      const sill = box(0.29, 0.035, 0.09, frameMaterial, 0.012)
      sill.position.set(x, y - 0.15, z + 0.03)
      group.add(sill)
    }
  }

  private addGarden(x: number, z: number, rotation: number, index: number): void {
    const garden = new THREE.Group()
    garden.position.set(x, 0.2, z)
    garden.rotation.y = rotation
    garden.userData.interaction = { kind: 'focus', id: `garden-${index}` }
    const soil = standard('#6b5142', 1)
    const border = standard('#c7b58b', 0.9)
    const wood = standard('#9a7a58', 0.95)
    const bed = box(0.92, 0.16, 0.52, soil, 0.035)
    bed.position.y = 0.08
    garden.add(bed)
    for (const side of [-1, 1]) {
      const longRail = box(0.98, 0.09, 0.065, border, 0.02)
      longRail.position.set(0, 0.14, side * 0.27)
      garden.add(longRail)
      const shortRail = box(0.065, 0.09, 0.52, border, 0.02)
      shortRail.position.set(side * 0.48, 0.14, 0)
      garden.add(shortRail)
    }
    const cropGeometry = new THREE.SphereGeometry(0.085, 8, 6)
    const cropMaterials = [standard('#6d956d', 0.9), standard('#8caa76', 0.9), standard('#5f8664', 0.9)]
    for (let row = 0; row < 3; row += 1) {
      for (let column = 0; column < 4; column += 1) {
        const crop = new THREE.Mesh(cropGeometry, cropMaterials[(row + column) % cropMaterials.length])
        crop.position.set(-0.3 + column * 0.2, 0.22 + (column % 2) * 0.025, -0.12 + row * 0.12)
        crop.scale.set(0.85, 1.15, 0.85)
        garden.add(crop)
      }
    }
    const postGeometry = new THREE.CylinderGeometry(0.024, 0.03, 0.38, 6)
    for (const px of [-0.56, 0.56]) {
      for (const pz of [-0.34, 0.34]) {
        const post = new THREE.Mesh(postGeometry, wood)
        post.position.set(px, 0.22, pz)
        garden.add(post)
      }
    }
    for (const pz of [-0.34, 0.34]) {
      const rail = box(1.16, 0.035, 0.035, wood, 0.012)
      rail.position.set(0, 0.29, pz)
      garden.add(rail)
    }
    this.root.add(garden)
  }

  private addSolarArray(x: number, z: number): void {
    const array = new THREE.Group()
    array.position.set(x, 0.2, z)
    array.userData.interaction = { kind: 'focus', id: 'solar' }
    const frame = standard('#aeb6ae', 0.5, 0.55)
    const panel = standard('#1f3b5b', 0.35, 0.45)
    const legGeometry = new THREE.CylinderGeometry(0.025, 0.025, 0.52, 6)
    for (const px of [-0.34, 0.34]) {
      for (const pz of [-0.22, 0.22]) {
        const leg = new THREE.Mesh(legGeometry, frame)
        leg.position.set(px, 0.26, pz)
        array.add(leg)
      }
    }
    const rack = new THREE.Group()
    rack.position.set(0, 0.62, 0)
    rack.rotation.x = -0.42
    rack.rotation.y = 0.48
    const backing = box(0.94, 0.045, 0.62, frame, 0.018)
    rack.add(backing)
    const surface = box(0.86, 0.025, 0.54, panel, 0.01)
    surface.position.y = 0.028
    rack.add(surface)
    for (const px of [-0.2, 0, 0.2]) {
      const line = box(0.012, 0.012, 0.54, frame, 0.004)
      line.position.set(px, 0.044, 0)
      rack.add(line)
    }
    const lineH = box(0.86, 0.012, 0.012, frame, 0.004)
    lineH.position.set(0, 0.045, 0)
    rack.add(lineH)
    array.add(rack)
    const inverter = box(0.22, 0.26, 0.12, standard('#465f5c', 0.7, 0.2), 0.03)
    inverter.position.set(0.66, 0.14, 0.12)
    array.add(inverter)
    this.root.add(array)
  }

  private addStreetLamps(): void {
    const metal = standard('#3d5552', 0.65, 0.35)
    this.lampMaterial = emissive('#ffd48a', 1.5)
    const positions: [number, number, number][] = [
      [-1.6, 1.12, 0.4], [1.45, 0.3, -0.3], [-0.78, -1.18, 0.5], [2.58, -0.5, 0.9], [-3.05, 3.15, -0.2],
    ]
    const poleGeometry = new THREE.CylinderGeometry(0.025, 0.034, 0.9, 7)
    const baseGeometry = new THREE.CylinderGeometry(0.07, 0.09, 0.08, 8)
    const capGeometry = new THREE.ConeGeometry(0.11, 0.09, 6)
    for (const [x, z, rotation] of positions) {
      const lamp = new THREE.Group()
      lamp.position.set(x, 0.18, z)
      lamp.rotation.y = rotation
      const base = new THREE.Mesh(baseGeometry, metal)
      base.position.y = 0.04
      lamp.add(base)
      const pole = new THREE.Mesh(poleGeometry, metal)
      pole.position.y = 0.48
      lamp.add(pole)
      const arm = box(0.24, 0.03, 0.03, metal, 0.01)
      arm.position.set(0.1, 0.93, 0)
      lamp.add(arm)
      const lantern = box(0.11, 0.15, 0.11, this.lampMaterial, 0.025)
      lantern.position.set(0.2, 0.84, 0)
      lamp.add(lantern)
      const cap = new THREE.Mesh(capGeometry, metal)
      cap.position.set(0.2, 0.955, 0)
      lamp.add(cap)
      const glow = makeGlow('#ffd48a', 1.45, 0.18)
      glow.rotation.x = -Math.PI / 2
      glow.position.set(0.2, 0.03, 0)
      lamp.add(glow)
      this.lampGlows.push(glow)
      this.root.add(lamp)
    }
  }

  private addFlowerBed(x: number, z: number, rotation: number, seed: number): void {
    const group = new THREE.Group()
    group.position.set(x, 0.2, z)
    group.rotation.y = rotation
    const soil = box(0.72, 0.12, 0.42, standard('#695043', 1), 0.03)
    soil.position.y = 0.06
    group.add(soil)
    const border = standard('#c8b68d', 0.9)
    for (const side of [-1, 1]) {
      const rail = box(0.76, 0.07, 0.05, border, 0.015)
      rail.position.set(0, 0.11, side * 0.22)
      group.add(rail)
    }
    const random = new SeededRandom(seed)
    const count = 10
    const stems = new THREE.InstancedMesh(new THREE.ConeGeometry(0.018, 0.16, 5), standard('#5f8564', 0.9), count)
    const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 7, 5), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82 }), count)
    const dummy = new THREE.Object3D()
    const palette = [new THREE.Color('#e5ad78'), new THREE.Color('#ca8d9f'), new THREE.Color('#d9c8a3'), new THREE.Color('#9d8bc4')]
    for (let i = 0; i < count; i += 1) {
      const fx = -0.29 + (i % 5) * 0.145 + random.range(-0.02, 0.02)
      const fz = (i < 5 ? -0.09 : 0.09) + random.range(-0.03, 0.03)
      const height = random.range(0.18, 0.3)
      dummy.position.set(fx, 0.12 + height * 0.5, fz)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(1, height / 0.16, 1)
      dummy.updateMatrix()
      stems.setMatrixAt(i, dummy.matrix)
      dummy.position.set(fx, 0.12 + height + 0.03, fz)
      dummy.scale.setScalar(random.range(0.8, 1.2))
      dummy.updateMatrix()
      heads.setMatrixAt(i, dummy.matrix)
      heads.setColorAt(i, palette[Math.floor(random.next() * palette.length)])
    }
    stems.instanceMatrix.needsUpdate = true
    heads.instanceMatrix.needsUpdate = true
    if (heads.instanceColor) heads.instanceColor.needsUpdate = true
    group.add(stems, heads)
    this.root.add(group)
  }

  private addBench(x: number, z: number, rotation: number): void {
    const group = new THREE.Group()
    group.position.set(x, 0.2, z)
    group.rotation.y = rotation
    const wood = standard('#a9855f', 0.9)
    const metal = standard('#415956', 0.7, 0.3)
    const seat = box(0.62, 0.055, 0.22, wood, 0.02)
    seat.position.y = 0.3
    group.add(seat)
    const back = box(0.62, 0.22, 0.045, wood, 0.02)
    back.position.set(0, 0.48, -0.11)
    back.rotation.x = -0.14
    group.add(back)
    for (const side of [-1, 1]) {
      const leg = box(0.05, 0.28, 0.18, metal, 0.015)
      leg.position.set(side * 0.24, 0.14, 0)
      group.add(leg)
    }
    this.root.add(group)
  }

  private addSign(x: number, z: number, rotation: number, accent: string): void {
    const group = new THREE.Group()
    group.position.set(x, 0.2, z)
    group.rotation.y = rotation
    const wood = standard('#9c7d5b', 0.92)
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 0.48, 6), wood)
    post.position.y = 0.24
    group.add(post)
    const board = box(0.36, 0.22, 0.045, standard('#d8c8a3', 0.85), 0.02)
    board.position.y = 0.5
    group.add(board)
    const mark = box(0.22, 0.035, 0.052, emissive(accent, 0.7), 0.01)
    mark.position.set(0, 0.54, 0.006)
    group.add(mark)
    const mark2 = box(0.15, 0.028, 0.052, standard('#5d6e63', 0.85), 0.01)
    mark2.position.set(-0.02, 0.47, 0.006)
    group.add(mark2)
    this.root.add(group)
  }

  private buildSettlement(): void {
    const cream = standard('#d9c9a5', 0.78)
    const sage = standard('#9cae91', 0.82)
    const terracotta = standard('#b87358', 0.8)
    const dark = standard('#405c58', 0.7)
    const frame = standard('#5f5e4d', 0.82)
    const metal = standard('#8b9a97', 0.5, 0.45)
    const windowMaterial = emissive('#ffc36a', 2.3)
    this.windowMaterials.push(windowMaterial)
    const depot = new THREE.Group()
    depot.position.set(0, 0.25, 0)
    depot.userData.interaction = { kind: 'focus', id: 'depot' }
    const depotBody = box(1.35, 0.9, 1.15, cream)
    depotBody.position.y = 0.48
    depot.add(depotBody)
    const depotRoof = new THREE.Mesh(new THREE.ConeGeometry(1.02, 0.5, 4), terracotta)
    depotRoof.position.y = 1.18
    depotRoof.rotation.y = Math.PI / 4
    depot.add(depotRoof)
    this.addWindows(depot, windowMaterial, frame, 0.58, 0.6)
    const depotDoor = box(0.25, 0.42, 0.035, dark, 0.02)
    depotDoor.position.set(0, 0.43, 0.59)
    depot.add(depotDoor)
    const depotAwning = box(0.48, 0.045, 0.18, terracotta, 0.018)
    depotAwning.position.set(0, 0.7, 0.66)
    depot.add(depotAwning)
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.32, 8), metal)
    vent.position.set(0.42, 1.03, -0.2)
    depot.add(vent)
    const ventCap = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.08, 8), dark)
    ventCap.position.set(0.42, 1.23, -0.2)
    depot.add(ventCap)
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.56, 6), metal)
    antenna.position.set(-0.48, 1.26, -0.18)
    depot.add(antenna)
    const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), emissive('#ffc36a', 2))
    antennaTip.position.set(-0.48, 1.56, -0.18)
    depot.add(antennaTip)
    this.root.add(depot)
    const houses = [[-1.1, -2.2, 0.8], [3.25, 2.55, 0.66], [-3.1, -1.4, 0.68], [3.2, 1.3, 0.72]] as const
    houses.forEach(([x, z, scale], index) => {
      const house = new THREE.Group()
      house.position.set(x, 0.2, z)
      house.scale.setScalar(scale)
      const body = box(1.1, 0.82, 0.95, index % 2 ? sage : cream)
      body.position.y = 0.45
      house.add(body)
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.86, 0.48, 4), index % 2 ? terracotta : dark)
      roof.position.y = 1.1
      roof.rotation.y = Math.PI / 4
      house.add(roof)
      this.addWindows(house, windowMaterial, frame, 0.47, 0.49)
      const door = box(0.2, 0.38, 0.035, index % 2 ? dark : terracotta, 0.018)
      door.position.set(0, 0.4, 0.5)
      house.add(door)
      if (index % 2 === 0) {
        const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.32, 7), metal)
        chimney.position.set(0.34, 1.2, -0.16)
        house.add(chimney)
      } else {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.45, 6), metal)
        pole.position.set(-0.3, 1.32, -0.15)
        house.add(pole)
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), emissive('#ffc36a', 1.8))
        tip.position.set(-0.3, 1.56, -0.15)
        house.add(tip)
      }
      this.root.add(house)
    })
    const crateMaterial = standard('#ad8058', 0.9)
    const crateGeo = new RoundedBoxGeometry(0.25, 0.25, 0.25, 2, 0.025)
    for (let i = 0; i < 7; i += 1) {
      const crate = new THREE.Mesh(crateGeo, crateMaterial)
      crate.position.set(-0.9 + (i % 3) * 0.3, 0.35 + Math.floor(i / 3) * 0.25, 0.9)
      crate.rotation.y = this.random.range(-0.2, 0.2)
      this.root.add(crate)
    }
    const charger = new THREE.Group()
    const chargerPoint = gridToWorld(CHARGER)
    charger.position.set(chargerPoint.x, 0.23, chargerPoint.z)
    charger.userData.interaction = { kind: 'charger' }
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 32), dark)
    charger.add(pad)
    const padRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.035, 8, 32), emissive('#e8bb69', 1.8))
    padRing.rotation.x = Math.PI / 2
    padRing.position.y = 0.07
    charger.add(padRing)
    const bollardGeometry = new THREE.CylinderGeometry(0.045, 0.06, 0.18, 8)
    const lampGeometry = new THREE.SphereGeometry(0.05, 8, 6)
    const lampMaterial = emissive('#ffd076', 2.2)
    for (let i = 0; i < 3; i += 1) {
      const angle = i / 3 * Math.PI * 2 + 0.4
      const bollard = new THREE.Mesh(bollardGeometry, dark)
      bollard.position.set(Math.cos(angle) * 0.58, 0.1, Math.sin(angle) * 0.58)
      charger.add(bollard)
      const lamp = new THREE.Mesh(lampGeometry, lampMaterial)
      lamp.position.set(Math.cos(angle) * 0.58, 0.23, Math.sin(angle) * 0.58)
      charger.add(lamp)
      this.chargerIndicators.push(lamp)
    }
    this.chargerGlow = makeGlow('#f4c66e', 1.8, 0.32)
    this.chargerGlow.rotation.x = -Math.PI / 2
    this.chargerGlow.position.y = 0.1
    charger.add(this.chargerGlow)
    this.root.add(charger)
    this.addGarden(-3.5, 2.55, 0.24, 0)
    this.addGarden(3.65, -2.45, -0.32, 1)
    this.addGarden(-0.15, -3.75, 0.08, 2)
    this.addSolarArray(-3.45, -2.55)
    this.addStreetLamps()
    this.addFlowerBed(3.9, 1.85, -0.3, 901)
    this.addFlowerBed(-2.4, -2.9, 0.2, 917)
    this.addFlowerBed(-3.95, 0.6, 0.55, 933)
    this.addBench(-2.55, 3.1, -0.45)
    this.addBench(2.85, -3.15, -2.1)
    this.addSign(-0.95, 1.5, 0.55, '#e7b66e')
    this.addSign(1.75, -0.55, -0.6, '#65c4c0')
    const fenceWood = standard('#9b7b58', 0.95)
    const fencePost = new THREE.CylinderGeometry(0.025, 0.03, 0.36, 6)
    const boundary = new THREE.Group()
    for (let i = 0; i < 6; i += 1) {
      const post = new THREE.Mesh(fencePost, fenceWood)
      post.position.set(0.7 + i * 0.25, 0.2, -4.02 - Math.sin(i * 0.5) * 0.12)
      boundary.add(post)
    }
    const boundaryRail = box(1.3, 0.035, 0.035, fenceWood, 0.012)
    boundaryRail.position.set(1.32, 0.28, -4.07)
    boundary.add(boundaryRail)
    this.root.add(boundary)
    this.buildResources()
    this.buildConstruction()
  }

  private buildResources(): void {
    const colors = ['#8db8a0', '#d49b65', '#a48db6']
    this.simulation.resources.forEach((resource, index) => {
      const group = new THREE.Group()
      const point = gridToWorld(resource.position)
      group.position.set(point.x, 0.25, point.z)
      group.userData.interaction = { kind: 'resource', id: resource.id }
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.55, 0.12, 10), standard('#788c73', 1))
      group.add(base)
      for (let i = 0; i < 5; i += 1) {
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.16 + (i % 2) * 0.05, 0), emissive(colors[index], 0.65))
        crystal.position.set(Math.cos(i * 1.7) * 0.25, 0.18 + (i % 2) * 0.08, Math.sin(i * 1.7) * 0.25)
        crystal.scale.y = 1.5
        group.add(crystal)
      }
      const marker = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.015, 6, 24), emissive(colors[index], 0.7))
      marker.rotation.x = Math.PI / 2
      marker.position.y = 0.07
      group.add(marker)
      this.resourceVisuals.push(group)
      this.root.add(group)
    })
  }

  private buildConstruction(): void {
    const point = gridToWorld(CONSTRUCTION)
    const group = new THREE.Group()
    group.position.set(point.x, 0.25, point.z)
    group.userData.interaction = { kind: 'focus', id: 'construction' }
    this.constructionFoundation = box(1.15, 0.12, 0.95, standard('#b9a77e', 0.9), 0.025)
    this.constructionFoundation.position.y = 0.08
    group.add(this.constructionFoundation)
    this.constructionWalls = box(0.9, 0.85, 0.72, standard('#c88e6c', 0.8), 0.04)
    this.constructionWalls.position.y = 0.52
    group.add(this.constructionWalls)
    this.constructionRoof = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.42, 4), standard('#607e73', 0.8))
    this.constructionRoof.position.y = 1.15
    this.constructionRoof.rotation.y = Math.PI / 4
    group.add(this.constructionRoof)
    const timber = standard('#b29364', 0.92)
    const postGeometry = new THREE.CylinderGeometry(0.022, 0.026, 1.22, 6)
    for (const px of [-0.54, 0.54]) {
      for (const pz of [-0.44, 0.44]) {
        const post = new THREE.Mesh(postGeometry, timber)
        post.position.set(px, 0.68, pz)
        group.add(post)
      }
    }
    for (const pz of [-0.44, 0.44]) {
      const railTop = box(1.1, 0.035, 0.035, timber, 0.012)
      railTop.position.set(0, 1.02, pz)
      group.add(railTop)
      const railMid = box(1.1, 0.03, 0.03, timber, 0.012)
      railMid.position.set(0, 0.58, pz)
      group.add(railMid)
    }
    for (const px of [-0.54, 0.54]) {
      const railTop = box(0.035, 0.035, 0.9, timber, 0.012)
      railTop.position.set(px, 1.02, 0)
      group.add(railTop)
    }
    const scaffold = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.018, 5, 4), new THREE.MeshBasicMaterial({ color: '#e6c27d', transparent: true, opacity: 0.7 }))
    scaffold.rotation.x = Math.PI / 2
    scaffold.position.y = 0.2
    group.add(scaffold)
    const crateGeo = new RoundedBoxGeometry(0.22, 0.22, 0.22, 2, 0.02)
    const crateMat = standard('#ad8058', 0.9)
    for (let i = 0; i < 3; i += 1) {
      const crate = new THREE.Mesh(crateGeo, crateMat)
      crate.position.set(-0.68 - (i % 2) * 0.04, 0.12 + Math.floor(i / 2) * 0.2, 0.36 - i * 0.26)
      crate.rotation.y = 0.1 * i
      group.add(crate)
    }
    const celebration = new THREE.Group()
    celebration.visible = false
    const orbGeometry = new THREE.SphereGeometry(0.095, 8, 6)
    this.celebrationMaterials = [new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.9 }), new THREE.MeshBasicMaterial({ color: '#7bd6d0', transparent: true, opacity: 0.9 }), new THREE.MeshBasicMaterial({ color: '#f2e6c8', transparent: true, opacity: 0.9 })]
    for (let i = 0; i < 12; i += 1) {
      celebration.add(new THREE.Mesh(orbGeometry, this.celebrationMaterials[i % 3]))
    }
    this.celebrationGroup = celebration
    group.add(celebration)
    this.root.add(group)
  }

  private buildPortals(): void {
    const cream = standard('#d1c19c', 0.8)
    const frame = standard('#5b5a4b', 0.82)
    const metal = standard('#899b98', 0.5, 0.45)
    const windowMaterial = emissive('#ffc36a', 2.1)
    this.windowMaterials.push(windowMaterial)
    const workshop = new THREE.Group()
    workshop.position.set(-2.15, 0.25, 0.65)
    const body = box(1.35, 0.9, 1.1, standard('#899f91', 0.82))
    body.position.y = 0.45
    workshop.add(body)
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1, 0.45, 4), standard('#b8765d', 0.8)) as THREE.Mesh
    roof.position.y = 1.12
    roof.rotation.y = Math.PI / 4
    workshop.add(roof)
    const doorFrame = box(0.58, 0.62, 0.05, frame, 0.025)
    doorFrame.position.set(0, 0.45, 0.57)
    workshop.add(doorFrame)
    for (const side of [-1, 1]) {
      const doorPanel = box(0.23, 0.53, 0.055, standard('#3f5f5c', 0.75), 0.018)
      doorPanel.position.set(side * 0.13, 0.44, 0.6)
      workshop.add(doorPanel)
      const doorWindow = box(0.12, 0.14, 0.062, windowMaterial, 0.012)
      doorWindow.position.set(side * 0.13, 0.56, 0.61)
      workshop.add(doorWindow)
    }
    const awning = box(0.82, 0.05, 0.2, standard('#b8765d', 0.8), 0.018)
    awning.position.set(0, 0.82, 0.66)
    awning.rotation.x = 0.16
    workshop.add(awning)
    this.addWindows(workshop, windowMaterial, frame, 0.54, 0.56)
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.34, 8), metal)
    chimney.position.set(-0.42, 1.18, -0.18)
    workshop.add(chimney)
    const gear = new THREE.Group()
    gear.position.set(0.5, 0.56, 0.585)
    const gearMaterial = standard('#b9855f', 0.4, 0.6)
    gear.add(new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.04, 6, 16), gearMaterial))
    for (let i = 0; i < 6; i += 1) {
      const angle = (i / 6) * Math.PI * 2
      const tooth = box(0.055, 0.07, 0.045, gearMaterial, 0.01)
      tooth.position.set(Math.cos(angle) * 0.18, Math.sin(angle) * 0.18, 0)
      tooth.rotation.z = angle
      gear.add(tooth)
    }
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.09, 8), standard('#3e5552', 0.6, 0.4))
    axle.rotation.x = Math.PI / 2
    gear.add(axle)
    workshop.add(gear)
    this.workshopGear = gear
    const barrelGeometry = new THREE.CylinderGeometry(0.12, 0.13, 0.32, 10)
    const barrelMaterial = standard('#8d6a4f', 0.85)
    for (const [bx, bz] of [[-0.98, 0.36], [-0.96, 0.06]]) {
      const barrel = new THREE.Mesh(barrelGeometry, barrelMaterial)
      barrel.position.set(bx, 0.24, bz)
      workshop.add(barrel)
    }
    const propCrate = box(0.26, 0.24, 0.24, standard('#ad8058', 0.9), 0.03)
    propCrate.position.set(0.94, 0.24, 0.38)
    propCrate.rotation.y = 0.25
    workshop.add(propCrate)
    this.workshopSculpture = new THREE.Group()
    this.workshopSculpture.position.set(0, 1.65, 0.05)
    const sculptureMaterial = new THREE.MeshPhysicalMaterial({ color: '#a68cc0', emissive: '#3c6570', emissiveIntensity: 0.8, metalness: 0.7, roughness: 0.2, clearcoat: 0.8 })
    const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.42, 0.095, 64, 10, 2, 3), sculptureMaterial)
    knot.rotation.x = 0.4
    this.workshopSculpture.add(knot)
    const sculptureRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.025, 8, 48), emissive('#e1b16b', 1.4))
    sculptureRing.rotation.x = Math.PI / 2
    this.workshopSculpture.add(sculptureRing)
    const arcA = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.022, 6, 32, 2.2), emissive('#76c5c0', 1.2))
    arcA.rotation.set(0.5, 0.2, 0.4)
    this.workshopSculpture.add(arcA)
    const sculptureGlow = makeGlow('#a984bb', 2.2, 0.3)
    sculptureGlow.position.z = -0.2
    this.workshopSculpture.add(sculptureGlow)
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.18, 10), standard('#d5c8a9', 0.82))
    pedestal.position.set(0, 1.22, 0.05)
    workshop.add(pedestal)
    workshop.add(this.workshopSculpture)
    const workshopHit = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))
    workshopHit.position.y = 1.5
    workshop.add(workshopHit)
    this.addPortal({ id: 'workshop', target: 'morph', label: 'Enter the workshop sculpture', shortLabel: 'Workshop sculpture', anchor: new THREE.Vector3(-2.15, 1.9, 0.7), color: '#b99bd2', motif: 'sculpture', object: workshop })
    const observatory = new THREE.Group()
    observatory.position.set(2.05, 0.25, -1.35)
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.85, 0.7, 12), cream)
    base.position.y = 0.35
    observatory.add(base)
    const stoneBand = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.05, 8, 36), standard('#a99a7d', 0.9))
    stoneBand.rotation.x = Math.PI / 2
    stoneBand.position.y = 0.12
    observatory.add(stoneBand)
    const copperBand = new THREE.Mesh(new THREE.TorusGeometry(0.71, 0.035, 8, 36), standard('#b7855e', 0.42, 0.55))
    copperBand.rotation.x = Math.PI / 2
    copperBand.position.y = 0.66
    observatory.add(copperBand)
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.72, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), standard('#6c8d83', 0.5, 0.25))
    dome.position.y = 0.7
    observatory.add(dome)
    const obsDoor = box(0.32, 0.48, 0.055, standard('#3f5c59', 0.75), 0.025)
    obsDoor.position.set(0, 0.36, 0.74)
    observatory.add(obsDoor)
    const step = box(0.56, 0.09, 0.26, standard('#bfb18d', 0.9), 0.02)
    step.position.set(0, 0.1, 0.88)
    observatory.add(step)
    const ladderRailGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.82, 6)
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(ladderRailGeo, metal)
      rail.position.set(-0.58, 0.46, 0.42 + side * 0.1)
      rail.rotation.z = -0.3
      observatory.add(rail)
    }
    this.observatoryLens = new THREE.Group()
    this.observatoryLens.position.set(0, 1.12, 0.52)
    for (let i = 0; i < 3; i += 1) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28 + i * 0.13, 0.025, 8, 48), emissive(i === 1 ? '#e6b86b' : '#65c4c0', 1.5))
      this.observatoryLens.add(ring)
    }
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.27, 32), new THREE.MeshBasicMaterial({ color: '#172d56', transparent: true, opacity: 0.95 }))
    this.observatoryLens.add(lens)
    const lensGlow = makeGlow('#5cc6c4', 1.9, 0.35)
    lensGlow.position.z = -0.05
    this.observatoryLens.add(lensGlow)
    observatory.add(this.observatoryLens)
    const lensHit = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))
    lensHit.position.set(0, 1.1, 0.5)
    observatory.add(lensHit)
    this.addPortal({ id: 'observatory', target: 'abyss', label: 'Look through the observatory lens', shortLabel: 'Observatory lens', anchor: new THREE.Vector3(2.05, 1.35, -0.75), color: '#65c4c0', motif: 'lens', object: observatory })
  }

  private buildBots(): void {
    const bodyMaterial = standard('#d9c7a2', 0.6, 0.12)
    const darkMaterial = standard('#354d4c', 0.7, 0.16)
    const cargoMaterial = standard('#d9a15e', 0.75)
    const shadowMaterial = new THREE.MeshBasicMaterial({ color: '#10252a', transparent: true, opacity: 0.24, depthWrite: false })
    const eyeMaterial = emissive('#fff0c8', 1.8)
    const shadowGeometry = new THREE.CircleGeometry(0.3, 16)
    const cargoGeometry = new RoundedBoxGeometry(0.13, 0.13, 0.13, 2, 0.02)
    const wheelTireGeometry = new THREE.TorusGeometry(0.09, 0.034, 6, 12)
    const wheelSpokeGeometry = new THREE.BoxGeometry(0.022, 0.19, 0.022)
    const armGeometry = new THREE.CylinderGeometry(0.03, 0.042, 0.25, 6)
    const hatGeometry = new THREE.CylinderGeometry(0.15, 0.19, 0.09, 10)
    const hatMaterial = standard('#c8965d', 0.72, 0.15)
    const satchelGeometry = new RoundedBoxGeometry(0.14, 0.16, 0.09, 2, 0.025)
    const leatherMaterial = standard('#7d5a43', 0.85)
    const leafGeometry = new THREE.ConeGeometry(0.05, 0.14, 5)
    const leafMaterial = standard('#6f9a6f', 0.85)
    const strapGeometry = new THREE.BoxGeometry(0.04, 0.4, 0.3)
    for (const bot of this.simulation.bots) {
      const group = new THREE.Group()
      const initial = gridToWorld(bot.position)
      group.position.set(initial.x, 0.22, initial.z)
      group.scale.setScalar(1.12)
      group.userData.interaction = { kind: 'bot', id: bot.id }
      const accentMaterial = emissive(bot.accent, 0.8)
      const beaconMaterial = new THREE.MeshBasicMaterial({ color: bot.accent })
      const shadow = new THREE.Mesh(shadowGeometry, shadowMaterial)
      shadow.rotation.x = -Math.PI / 2
      shadow.position.y = 0.015
      group.add(shadow)
      const body = box(0.34, 0.38, 0.28, bodyMaterial, 0.07)
      body.position.y = 0.5
      group.add(body)
      const chest = box(0.25, 0.085, 0.035, accentMaterial, 0.018)
      chest.position.set(0, 0.56, 0.15)
      group.add(chest)
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 12, 8), bodyMaterial)
      head.position.y = 0.82
      head.scale.set(1, 0.85, 0.92)
      group.add(head)
      const visor = box(0.27, 0.12, 0.07, darkMaterial, 0.035)
      visor.position.set(0, 0.83, 0.13)
      group.add(visor)
      const eye = box(0.16, 0.045, 0.03, eyeMaterial, 0.014)
      eye.position.set(0, 0.835, 0.172)
      group.add(eye)
      const pupil = box(0.045, 0.045, 0.035, accentMaterial, 0.014)
      pupil.position.set(0.055, 0.835, 0.184)
      group.add(pupil)
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.2, 6), darkMaterial)
      antenna.position.y = 1.06
      group.add(antenna)
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), beaconMaterial)
      beacon.position.y = 1.18
      group.add(beacon)
      if (bot.role === 'builder') {
        const hat = new THREE.Mesh(hatGeometry, hatMaterial)
        hat.position.y = 0.99
        group.add(hat)
      } else if (bot.role === 'forager') {
        const satchel = new THREE.Mesh(satchelGeometry, leatherMaterial)
        satchel.position.set(-0.2, 0.46, 0.02)
        group.add(satchel)
        const leaf = new THREE.Mesh(leafGeometry, leafMaterial)
        leaf.position.set(0.16, 0.94, 0.02)
        leaf.rotation.z = -0.55
        group.add(leaf)
      } else {
        const parcel = new THREE.Mesh(cargoGeometry, cargoMaterial)
        parcel.position.set(0.215, 0.45, 0.02)
        group.add(parcel)
        const strap = new THREE.Mesh(strapGeometry, leatherMaterial)
        strap.position.set(0.02, 0.58, 0)
        strap.rotation.z = 0.55
        group.add(strap)
      }
      const backpack = box(0.24, 0.24, 0.12, darkMaterial, 0.04)
      backpack.position.set(0, 0.58, -0.17)
      group.add(backpack)
      const battery = box(0.12, 0.04, 0.03, accentMaterial, 0.012)
      battery.position.set(0, 0.63, -0.24)
      group.add(battery)
      const arms: THREE.Group[] = []
      for (const side of [-1, 1]) {
        const pivot = new THREE.Group()
        pivot.position.set(side * 0.215, 0.61, 0)
        const arm = new THREE.Mesh(armGeometry, accentMaterial)
        arm.position.y = -0.11
        pivot.add(arm)
        pivot.rotation.z = side * 0.22
        group.add(pivot)
        arms.push(pivot)
      }
      const wheels: THREE.Group[] = []
      for (const side of [-1, 1]) {
        const pivot = new THREE.Group()
        pivot.position.set(side * 0.15, 0.18, 0)
        const tire = new THREE.Mesh(wheelTireGeometry, darkMaterial)
        tire.rotation.y = Math.PI / 2
        const spoke = new THREE.Mesh(wheelSpokeGeometry, accentMaterial)
        pivot.add(tire, spoke)
        group.add(pivot)
        wheels.push(pivot)
      }
      const cargo = new THREE.Group()
      cargo.position.set(0, 0.52, -0.28)
      const cargoA = new THREE.Mesh(cargoGeometry, cargoMaterial)
      cargoA.position.set(-0.075, 0, 0.02)
      const cargoB = new THREE.Mesh(cargoGeometry, cargoMaterial)
      cargoB.position.set(0.085, 0.02, -0.03)
      cargoB.rotation.y = 0.3
      cargo.add(cargoA, cargoB)
      cargo.visible = false
      group.add(cargo)
      const indicator = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.018, 6, 24), new THREE.MeshBasicMaterial({ color: bot.accent, transparent: true, opacity: 0.75 }))
      indicator.rotation.x = Math.PI / 2
      indicator.position.y = 0.045
      group.add(indicator)
      this.botVisuals.set(bot.id, { group, cargo, indicator, beacon, arms, wheels, head, greet: 0 })
      this.root.add(group)
    }
  }

  protected applyCamera(): void {
    super.applyCamera()
    if (this.camera && this.camera.position.y < 0.55) {
      this.camera.position.y = 0.55
      this.camera.lookAt(this.target)
      this.camera.updateMatrixWorld()
    }
  }

  drag(dx: number, dy: number, camera: THREE.PerspectiveCamera): void {
    this.focusTween = null
    super.drag(dx, dy, camera)
  }

  pan(dx: number, dy: number, camera: THREE.PerspectiveCamera): void {
    this.focusTween = null
    super.pan(dx, dy, camera)
  }

  zoom(delta: number, x: number, y: number, camera: THREE.PerspectiveCamera): void {
    this.focusTween = null
    super.zoom(delta, x, y, camera)
  }

  focusOn(id: string): string {
    const normalized = id === 'gardens' ? 'garden-1' : id
    const config = FOCUS_CONFIGS.find((item) => item.id === normalized)
    if (!config) return ''
    this.followBotId = null
    this.focusTween = {
      fromTarget: this.target.clone(),
      toTarget: new THREE.Vector3(...config.target),
      fromYaw: this.yaw,
      toYaw: config.yaw,
      fromPitch: this.pitch,
      toPitch: config.pitch,
      fromDistance: this.distance,
      toDistance: config.distance,
      elapsed: 0,
      duration: 1.25,
    }
    return config.label.replace('Focus ', '')
  }

  followBot(id: number): void {
    this.focusTween = null
    this.followBotId = id
    this.distance = clamp(this.distance, 3.8, 5.8)
    this.pitch = clamp(this.pitch, 0.28, 0.62)
    this.applyCamera()
  }

  greetBot(id: number): void {
    const visual = this.botVisuals.get(id)
    if (visual) visual.greet = 1.5
  }

  takeCelebrationFlag(): boolean {
    if (!this.celebrationAnnounced && this.simulation.constructionCelebrated) {
      this.celebrationAnnounced = true
      return true
    }
    return false
  }

  stopFollowing(): void {
    this.followBotId = null
  }

  getProximityHint(camera: THREE.PerspectiveCamera): string {
    if (this.followBotId !== null) {
      const bot = this.simulation.getBot(this.followBotId)
      return bot ? `Following ${bot.name} · Esc to release` : ''
    }
    for (const portal of this.portals) {
      if (camera.position.distanceTo(portal.anchor) < 3.4 && isOnScreen(portal.anchor, camera)) return portal.label
    }
    return ''
  }

  private advanceFocusTween(dt: number): void {
    if (!this.focusTween) return
    this.focusTween.elapsed += dt
    const t = easeInOut(clamp(this.focusTween.elapsed / this.focusTween.duration, 0, 1))
    this.target.lerpVectors(this.focusTween.fromTarget, this.focusTween.toTarget, t)
    this.yaw = this.focusTween.fromYaw + (this.focusTween.toYaw - this.focusTween.fromYaw) * t
    this.pitch = clamp(this.focusTween.fromPitch + (this.focusTween.toPitch - this.focusTween.fromPitch) * t, this.minPitch, this.maxPitch)
    this.distance = clamp(this.focusTween.fromDistance + (this.focusTween.toDistance - this.focusTween.fromDistance) * t, this.minDistance, this.maxDistance)
    this.applyCamera()
    if (t >= 1) this.focusTween = null
  }

  updateWhilePaused(dt: number, _camera: THREE.PerspectiveCamera): void {
    this.advanceFocusTween(dt)
  }

  getDaylight(): number {
    return 0.5 + 0.5 * Math.cos((this.cycleTime / this.cycleDuration) * Math.PI * 2)
  }

  toggleDaylight(): boolean {
    this.cycleTime = this.getDaylight() > 0.5 ? this.cycleDuration * 0.5 : 0
    this.updateDaylight()
    return this.getDaylight() < 0.5
  }

  private updateDaylight(): void {
    const day = clamp(this.getDaylight(), 0, 1)
    if (!this.hemiLight) return
    this.hemiLight.intensity = 0.68 + day * 1.07
    this.hemiLight.color.setRGB(0.42 + day * 0.58, 0.5 + day * 0.394, 0.75 - day * 0.04)
    this.hemiLight.groundColor.setRGB(0.055 + day * 0.039, 0.06 + day * 0.128, 0.12 + day * 0.08)
    this.sunLight.intensity = 0.8 + day * 2.45
    this.sunLight.color.setRGB(1, 0.77 + day * 0.108, 0.54 + day * 0.135)
    this.coolLight.intensity = 0.75 + day * 0.4
    this.coolLight.color.setRGB(0.43 + day * 0.056, 0.56 + day * 0.228, 0.81 - day * 0.045)
    this.rimLight.intensity = 4.5 + day * 2.5
    this.rimLight.color.setRGB(0.435 + day * 0.031, 0.584 + day * 0.188, 0.84 - day * 0.147)
    this.backdropMaterial.uniforms.uDaylight.value = day
    const windowIntensity = 3.6 - day * 1.3
    this.windowMaterials.forEach((material) => { material.emissiveIntensity = windowIntensity })
    if (this.lampMaterial) this.lampMaterial.emissiveIntensity = 3.4 - day * 1.9
    this.lampGlows.forEach((glow) => { (glow.material as THREE.ShaderMaterial).uniforms.uIntensity.value = 0.34 - day * 0.2 })
  }

  resize(width: number, height: number): void {
    const narrow = width / Math.max(1, height) < 0.8
    if (narrow === this.mobileComposition) return
    this.mobileComposition = narrow
    this.maxDistance = narrow ? 32 : 18
    if (narrow && this.distance > 12) this.distance = 24
    if (!narrow && this.distance > 20) this.distance = 15.9
    this.applyCamera()
  }

  update(dt: number, elapsed: number, camera: THREE.PerspectiveCamera): void {
    super.update(dt, elapsed, camera)
    if (!this.reducedMotion) this.cycleTime = (this.cycleTime + dt) % this.cycleDuration
    this.updateDaylight()
    if (this.sky) this.sky.position.copy(camera.position)
    this.simulation.update(dt)
    for (const bot of this.simulation.bots) this.updateBotVisual(bot, dt, elapsed)
    if (this.followBotId !== null) {
      const bot = this.simulation.getBot(this.followBotId)
      if (bot) {
        const point = gridToWorld(bot.position)
        const desired = new THREE.Vector3(point.x, 0.78, point.z)
        this.target.lerp(desired, Math.min(1, dt * 4.5))
        this.applyCamera()
      }
    } else if (this.focusTween) {
      this.advanceFocusTween(dt)
    }
    const progress = this.simulation.construction
    if (this.constructionWalls) {
      this.constructionWalls.visible = progress > 0.08
      this.constructionWalls.scale.y = clamp(progress * 1.4, 0.05, 1)
      this.constructionWalls.position.y = 0.15 + 0.37 * this.constructionWalls.scale.y
    }
    if (this.constructionRoof) {
      this.constructionRoof.visible = progress > 0.58
      this.constructionRoof.scale.setScalar(clamp((progress - 0.58) * 2.4, 0.05, 1))
    }
    if (this.workshopSculpture && !this.reducedMotion) {
      this.workshopSculpture.rotation.y += dt * 0.3
      this.workshopSculpture.rotation.z = Math.sin(elapsed * 0.5) * 0.12
    }
    if (this.observatoryLens && !this.reducedMotion) this.observatoryLens.rotation.z = Math.sin(elapsed * 0.35) * 0.08
    if (this.workshopSculpture) {
      const near = clamp(1 - camera.position.distanceTo(this.portals[0].anchor) / 4.2, 0, 1)
      this.workshopSculpture.scale.setScalar(1 + near * 0.07)
    }
    if (this.observatoryLens) {
      const near = clamp(1 - camera.position.distanceTo(this.portals[1].anchor) / 4.2, 0, 1)
      this.observatoryLens.scale.setScalar(1 + near * 0.07)
    }
    const activeHaulers = this.simulation.bots.filter((bot) => bot.cargo > 0).length
    const recharging = this.simulation.bots.filter((bot) => bot.state === 'recharge').length
    if (this.workshopGear && !this.reducedMotion && activeHaulers > 0) this.workshopGear.rotation.z += dt * (0.45 + activeHaulers * 0.4)
    if (this.chargerGlow) (this.chargerGlow.material as THREE.ShaderMaterial).uniforms.uIntensity.value = 0.25 + Math.sin(elapsed * (1.5 + recharging * 0.8)) * 0.06 + recharging * 0.03
    if (!this.reducedMotion) {
      const speed = 2.2 + recharging * 1.1
      const pulse = 1 + Math.sin(elapsed * speed) * 0.08
      this.chargerIndicators.forEach((lamp, index) => lamp.scale.setScalar(pulse + Math.sin(elapsed * speed + index * 1.3) * 0.06))
    }
    if (!this.simulation.constructionCelebrated && progress >= 0.999) {
      this.simulation.constructionCelebrated = true
      this.celebrationActive = true
      this.celebrationTime = 3
      if (this.celebrationGroup) this.celebrationGroup.visible = true
    }
    if (this.celebrationActive && this.celebrationGroup) {
      if (!this.reducedMotion) this.celebrationTime -= dt
      const t = clamp(1 - this.celebrationTime / 3, 0, 1)
      const displayT = this.reducedMotion ? 0.25 : t
      const fade = clamp(1 - displayT, 0, 1)
      this.celebrationGroup.rotation.y = displayT * 2.2
      this.celebrationGroup.children.forEach((child, index) => {
        const angle = index * 2.39996
        const radius = 0.8 + (index % 4) * 0.2 + displayT * 1.5
        child.position.set(Math.cos(angle) * radius, 0.95 + displayT * (1.25 + (index % 3) * 0.35), Math.sin(angle) * radius)
        child.scale.setScalar(1.0 + fade * 0.6)
      })
      this.celebrationMaterials.forEach((material) => { material.opacity = 0.2 + fade * 0.8 })
      if (this.celebrationTime <= 0) {
        this.celebrationActive = false
        this.celebrationGroup.visible = false
      }
    }
    this.resourceVisuals.forEach((visual, index) => {
      const stock = this.simulation.resources[index].stock
      visual.scale.setScalar(0.82 + clamp(stock / 8, 0, 1) * 0.18)
    })
  }

  private updateBotVisual(bot: Bot, dt: number, elapsed: number): void {
    const visual = this.botVisuals.get(bot.id)
    if (!visual) return
    const point = gridToWorld(bot.position)
    const target = new THREE.Vector3(point.x, 0.22 + Math.sin(elapsed * 4 + bot.id) * 0.014, point.z)
    visual.group.position.lerp(target, Math.min(1, dt * 9))
    const dx = bot.position.x - bot.previousPosition.x
    const dy = bot.position.y - bot.previousPosition.y
    const moved = Math.hypot(dx, dy) > 0.0008
    if (moved) visual.group.rotation.y = Math.atan2(dx, dy)
    visual.cargo.visible = bot.cargo > 0
    visual.cargo.children.forEach((child, index) => { child.visible = index < bot.cargo })
    visual.indicator.visible = bot.state !== 'idle'
    const stateColor = bot.state === 'recharge' ? '#ffd36b' : bot.state === 'gather' ? '#8fd3b2' : bot.state === 'deliver' ? '#f2bd6c' : '#9fc9cf'
    ;(visual.indicator.material as THREE.MeshBasicMaterial).color.set(stateColor)
    ;(visual.beacon.material as THREE.MeshBasicMaterial).color.set(bot.state === 'idle' ? bot.accent : stateColor)
    visual.beacon.scale.setScalar(bot.state === 'idle' ? 1 : 1.18 + Math.sin(elapsed * 5 + bot.id) * 0.16)
    visual.indicator.scale.setScalar(bot.state === 'recharge' ? 1.18 + Math.sin(elapsed * 5) * 0.08 : 1)
    const working = bot.state === 'gather'
    visual.greet = Math.max(0, visual.greet - dt)
    const greeting = visual.greet > 0
    visual.head.rotation.z = greeting ? Math.sin(elapsed * 10 + bot.id) * 0.16 : visual.head.rotation.z * 0.82
    visual.arms.forEach((arm, index) => {
      if (greeting && index === 1) {
        arm.rotation.x = Math.sin(elapsed * 14 + bot.id) * 0.55
        arm.rotation.z = -1.55 + Math.sin(elapsed * 14 + bot.id) * 0.22
      } else {
        if (index === 1) arm.rotation.z += (0.22 - arm.rotation.z) * 0.2
        arm.rotation.x = moved ? Math.sin(elapsed * 8 + bot.id + index * Math.PI) * 0.55 : working ? Math.sin(elapsed * 9 + bot.id + index * Math.PI) * 0.65 : bot.state === 'recharge' ? -0.35 : arm.rotation.x * 0.82
      }
    })
    if (!this.reducedMotion && moved) {
      visual.wheels.forEach((wheel) => { wheel.rotation.x += dt * 7 })
    }
  }
}
