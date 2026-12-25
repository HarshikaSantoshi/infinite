import * as THREE from 'three'
import { BaseWorld } from '../engine/BaseWorld'
import { clamp, easeInOut } from '../engine/random'
import { isOnScreen } from '../engine/math'
import { cursorZoom } from '../engine/math'
import { emissive, makeGlow } from '../engine/visuals'
import type { WorldPose } from '../engine/types'

const fractalVertex = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const fractalFragment = `
uniform vec2 uResolution;
uniform vec2 uCenter;
uniform float uZoom;
uniform float uTime;
varying vec2 vUv;
vec3 palette(float phase){
  phase+=uTime*.006;
  vec3 ink=vec3(.006,.012,.06);
  vec3 ultra=vec3(.025,.07,.38);
  vec3 turq=vec3(.02,.56,.64);
  vec3 amber=vec3(1.,.57,.16);
  vec3 ivory=vec3(1.,.92,.72);
  vec3 c=mix(ink,ultra,.5+.5*sin(phase));
  c=mix(c,turq,.34+.3*sin(phase*1.35+.55));
  float band=pow(max(0.,sin(phase*2.05+.95)),13.);
  c=mix(c,amber,band*.72);
  c+=ivory*pow(max(0.,sin(phase+.4)),18.)*.3;
  return c;
}
void main(){
  vec2 p=vUv-.5;
  p.x*=uResolution.x/uResolution.y;
  vec2 c=uCenter+p*(2.85/uZoom);
  vec2 z=vec2(0.);
  float trap=10.;
  float iter=0.;
  float iterLimit=clamp(80.+log(uZoom)*8.,80.,120.);
  bool escaped=false;
  for(int i=0;i<120;i++){
    if(float(i)>=iterLimit) break;
    z=vec2(z.x*z.x-z.y*z.y,2.*z.x*z.y)+c;
    float r2=dot(z,z);
    trap=min(trap,abs(length(z)-.44));
    if(r2>256.){
      iter=float(i)+1.-log(log(length(z)))/log(2.);
      escaped=true;
      break;
    }
    iter=float(i);
  }
  vec3 color;
  if(escaped){
    color=palette(iter*.12+log(1.+iter)*.9);
    float fil=exp(-trap*30.);
    float fine=pow(fil,8.)*smoothstep(1.6,3.2,log(uZoom));
    color*= .84+.22*fine;
    color+=vec3(.1,.38,.44)*fine*.2+vec3(.9,.62,.28)*pow(fil,14.)*.16*smoothstep(1.6,3.2,log(uZoom));
    color*=1.-.38*smoothstep(iterLimit-16.,iterLimit,iter);
  }else{
    float fil=pow(exp(-trap*50.),4.);
    color=vec3(.004,.008,.042)+vec3(.012,.1,.14)*fil+vec3(.35,.2,.06)*pow(fil,2.)*.35;
  }
  color*=1.-.22*pow(length(p)*1.5,2.);
  gl_FragColor=vec4(color,1.);
}
`

export interface AbyssRegion {
  id: string
  name: string
  center: [number, number]
  zoom: number
  description: string
}

export const ABYSS_REGIONS: AbyssRegion[] = [
  { id: 'amber-spiral', name: 'The Amber Spiral', center: [-0.814, 0.173], zoom: 78, description: 'A seahorse spiral turning around a cluster of satellite minibrots.' },
  { id: 'seahorse-gate', name: 'The Seahorse Gate', center: [-0.743643887, 0.131825904], zoom: 24, description: 'A diagonal chain of minibrots along the boundary of the period-two bulb.' },
  { id: 'small-garden', name: 'The Small Garden', center: [-0.16, 1.04], zoom: 6.2, description: 'A period-three island blooming off the upper antenna of the set.' },
  { id: 'tidal-filigree', name: 'The Tidal Filigree', center: [-0.069, 0.9], zoom: 20, description: 'Branching filaments and small dark bays near the tip of the antenna.' },
]

export class Abyss extends BaseWorld {
  id = 'abyss' as const
  private material: THREE.ShaderMaterial
  private plane: THREE.Mesh
  private core = new THREE.Group()
  private center: [number, number] = [-0.814, 0.173]
  private zoomLevel = 78
  private width = 1
  private height = 1
  private idleTime = 0
  private drift = 0
  private driftBase: [number, number] = [-0.814, 0.173]
  private regionTween: { fromCenter: [number, number]; toCenter: [number, number]; fromZoom: number; toZoom: number; elapsed: number; duration: number } | null = null

  constructor() {
    super()
    this.minDistance = 4
    this.maxDistance = 8
    this.setDefaultPose({ position: [0, 0, 5], target: [0, 0, 0] })
    this.material = new THREE.ShaderMaterial({ uniforms: { uResolution: { value: new THREE.Vector2(1, 1) }, uCenter: { value: new THREE.Vector2(...this.center) }, uZoom: { value: this.zoomLevel }, uTime: { value: 0 } }, vertexShader: fractalVertex, fragmentShader: fractalFragment, depthWrite: false })
    this.plane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material)
    this.plane.position.z = -2
    this.plane.scale.set(8, 8, 1)
    this.plane.renderOrder = -2
    this.root.add(this.plane)
    this.buildCore()
    this.root.add(new THREE.AmbientLight('#6c83b0', 1))
  }

  private buildCore(): void {
    this.core.position.set(1.75, -0.72, 0.6)
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.078, 18, 12), emissive('#ffd182', 2.6))
    this.core.add(orb)
    const ringMaterial = new THREE.MeshBasicMaterial({ color: '#f0d7a1', transparent: true, opacity: 0.72 })
    const tealMaterial = new THREE.MeshBasicMaterial({ color: '#70d0cf', transparent: true, opacity: 0.62 })
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.007, 6, 40, 4.6), ringMaterial)
    ringA.rotation.set(0.7, 0.3, 0.2)
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.005, 6, 48, 3.4), tealMaterial)
    ringB.rotation.set(-0.45, 0.55, 0.7)
    this.core.add(ringA, ringB)
    const glow = makeGlow('#f1c171', 1.1, 0.38)
    glow.position.z = -0.12
    this.core.add(glow)
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))
    this.core.add(hit)
    this.addPortal({ id: 'core', target: 'cosmos', label: 'Return through the luminous core', shortLabel: 'Luminous core · return to Cosmos', anchor: new THREE.Vector3(1.75, -0.72, 0.8), color: '#f2c979', motif: 'core', object: this.core })
  }

  resize(width: number, height: number): void {
    this.width = width
    this.height = height
    this.material.uniforms.uResolution.value.set(width, height)
    const narrow = width / Math.max(1, height) < 0.8
    const x = narrow ? 0.48 : 1.75
    const y = narrow ? -0.62 : -0.72
    this.core.position.set(x, y, 0.6)
    const portal = this.portals[0]
    if (portal) portal.anchor.set(x, y, 0.8)
  }

  drag(dx: number, dy: number, camera: THREE.PerspectiveCamera): void {
    this.camera = camera
    this.regionTween = null
    const scale = 2.85 / this.zoomLevel
    this.center[0] = clamp(this.center[0] - (dx / this.width) * scale * (this.width / this.height), -1.85, 0.15)
    this.center[1] = clamp(this.center[1] + (dy / this.height) * scale, -0.45, 1.25)
    this.idleTime = 0
    this.driftBase = [...this.center]
    this.material.uniforms.uCenter.value.set(...this.center)
  }

  pan(dx: number, dy: number, camera: THREE.PerspectiveCamera): void {
    this.drag(dx * 1.3, dy * 1.3, camera)
  }

  move(amount: number, camera: THREE.PerspectiveCamera): void {
    this.zoom(-amount * 120, this.width / 2, this.height / 2, camera)
  }

  zoom(delta: number, x: number, y: number, _camera: THREE.PerspectiveCamera): void {
    const aspect = this.width / Math.max(1, this.height)
    const cursor: [number, number] = [(x / this.width - 0.5) * aspect * 2.85, (0.5 - y / this.height) * 2.85]
    const result = cursorZoom(this.center, this.zoomLevel, delta, cursor)
    this.center = [clamp(result.center[0], -1.85, 0.15), clamp(result.center[1], -0.45, 1.25)]
    this.zoomLevel = result.zoom
    this.material.uniforms.uCenter.value.set(...this.center)
    this.material.uniforms.uZoom.value = this.zoomLevel
    this.idleTime = 0
    this.driftBase = [...this.center]
    this.regionTween = null
  }

  pinch(scale: number, camera: THREE.PerspectiveCamera, x?: number, y?: number): void {
    this.zoom(-Math.log(scale) * 1000, x ?? this.width / 2, y ?? this.height / 2, camera)
  }

  driftToRegion(index: number): void {
    const region = ABYSS_REGIONS[index]
    if (!region) return
    this.regionTween = { fromCenter: [...this.center], toCenter: [...region.center], fromZoom: this.zoomLevel, toZoom: region.zoom, elapsed: 0, duration: 1.8 }
    this.idleTime = 0
  }

  getRegion(index: number): AbyssRegion | undefined {
    return ABYSS_REGIONS[index]
  }

  getProximityHint(camera: THREE.PerspectiveCamera): string {
    const portal = this.portals[0]
    if (portal && camera.position.distanceTo(portal.anchor) < 2.3 && isOnScreen(portal.anchor, camera)) return 'Return through the luminous core'
    return ''
  }

  private advanceRegionTween(dt: number): void {
    if (!this.regionTween) return
    this.regionTween.elapsed += dt
    const t = easeInOut(clamp(this.regionTween.elapsed / this.regionTween.duration, 0, 1))
    this.center = [clamp(this.regionTween.fromCenter[0] + (this.regionTween.toCenter[0] - this.regionTween.fromCenter[0]) * t, -1.85, 0.15), clamp(this.regionTween.fromCenter[1] + (this.regionTween.toCenter[1] - this.regionTween.fromCenter[1]) * t, -0.45, 1.25)]
    this.zoomLevel = clamp(this.regionTween.fromZoom + (this.regionTween.toZoom - this.regionTween.fromZoom) * t, 0.7, 96)
    this.driftBase = [...this.center]
    this.material.uniforms.uCenter.value.set(...this.center)
    this.material.uniforms.uZoom.value = this.zoomLevel
    if (t >= 1) this.regionTween = null
  }

  updateWhilePaused(dt: number, _camera: THREE.PerspectiveCamera): void {
    this.advanceRegionTween(dt)
  }

  getPose(): WorldPose {
    return { ...super.getPose(), zoom: this.zoomLevel, center: [...this.center] }
  }

  setPose(pose: WorldPose, camera: THREE.PerspectiveCamera): void {
    super.setPose(pose, camera)
    if (pose.zoom) this.zoomLevel = clamp(pose.zoom, 0.7, 96)
    if (pose.center) this.center = [...pose.center]
    this.material.uniforms.uZoom.value = this.zoomLevel
    this.material.uniforms.uCenter.value.set(...this.center)
    this.driftBase = [...this.center]
    this.regionTween = null
  }

  update(dt: number, elapsed: number, camera: THREE.PerspectiveCamera): void {
    super.update(dt, elapsed, camera)
    this.idleTime += dt
    if (this.regionTween) {
      this.advanceRegionTween(dt)
    } else if (this.idleTime > 3 && !this.reducedMotion) {
      this.drift += dt * 0.08
      const offsetScale = 2.85 / this.zoomLevel * 0.012
      this.center[0] = this.driftBase[0] + Math.sin(this.drift) * offsetScale
      this.center[1] = this.driftBase[1] + Math.cos(this.drift * 0.8) * offsetScale * 0.65
      this.material.uniforms.uCenter.value.set(...this.center)
    }
    this.material.uniforms.uTime.value = this.reducedMotion ? 0 : elapsed
    if (!this.reducedMotion) {
      this.core.rotation.z += dt * 0.1
      this.core.scale.setScalar(1 + Math.sin(elapsed * 1.7) * 0.04)
    }
  }
}
