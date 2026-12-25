import * as THREE from 'three'
import { BaseWorld } from '../engine/BaseWorld'
import { clamp, easeInOut } from '../engine/random'
import { isOnScreen } from '../engine/math'
import { makeGlow } from '../engine/visuals'
import type { Interaction } from '../engine/types'
import { buildMorphArchitecture, type Mats } from './morph/architecture'
import { buildMorphDecor } from './morph/decor'

export interface MorphSculpture {
  id: string
  name: string
  description: string
  prompt: string
  focus: { position: [number, number, number]; target: [number, number, number] }
}

export const MORPH_SCULPTURES: MorphSculpture[] = [
  { id: 'sculpture-gyroid', name: 'The Gyroid', description: 'In the west chapel, a triply periodic minimal surface folds through a compact volume without ever crossing itself.', prompt: 'Focus The Gyroid', focus: { position: [-3.2, 2.35, -4.4], target: [-7.9, 1.5, -4.4] } },
  { id: 'sculpture-knot', name: 'The Knot', description: 'Beneath the eastern mirrors, a closed trefoil is wrapped in two slender companion strands that turn with its pearl and copper body.', prompt: 'Focus The Knot', focus: { position: [3.2, 2.35, -4.4], target: [7.9, 1.55, -4.4] } },
  { id: 'sculpture-bloom', name: 'The Bloom', description: 'At the crossing beneath the dome, rings of curved porcelain and teal petals breathe open and closed around a warm core.', prompt: 'Focus The Bloom', focus: { position: [0, 2.55, -0.8], target: [0, 2.0, -4.4] } },
  { id: 'sculpture-seed', name: 'The Seed', description: 'At the summit of the apse stair, a recursive seed-pod lantern of copper, pearl and teal ribs cradles the patterned aperture at its heart.', prompt: 'Focus The Seed', focus: { position: [1.25, 3.9, -10.0], target: [1.25, 3.62, -12.9] } },
]

const gyroidVertex = `
uniform float uTime;
uniform vec2 uPointer;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec3 vLocal;
void main(){
  vec3 p=position;
  float breath=sin(uTime*.45+position.y*2.2+position.x*1.7+position.z*1.3);
  p+=normal*breath*(.013+.008*length(uPointer));
  vec4 world=modelMatrix*vec4(p,1.);
  vNormal=normalize(normalMatrix*normal);
  vWorld=world.xyz;
  vLocal=position;
  gl_Position=projectionMatrix*viewMatrix*world;
}
`
const gyroidFragment = `
uniform float uTime;
uniform vec2 uPointer;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec3 vLocal;
void main(){
  vec3 n=normalize(vNormal);
  if(!gl_FrontFacing) n=-n;
  vec3 viewDir=normalize(cameraPosition-vWorld);
  vec3 keyDir=normalize(vec3(-.45,.75,.55));
  vec3 coolDir=normalize(vec3(.7,.15,-.6));
  vec3 copperDir=normalize(vec3(.1,-.35,-.9));
  float key=max(dot(n,keyDir),0.);
  float cool=max(dot(n,coolDir),0.);
  float copper=max(dot(n,copperDir),0.);
  float fres=pow(1.-max(dot(n,viewDir),0.),3.0);
  vec3 R=reflect(-viewDir,n);
  vec3 env=mix(vec3(.02,.03,.055),vec3(.28,.32,.4),smoothstep(-.55,.75,R.y));
  env+=vec3(1.,.82,.62)*pow(max(dot(R,keyDir),0.),22.)*.95;
  env+=vec3(.22,.58,.66)*pow(max(dot(R,coolDir),0.),16.)*.55;
  env+=vec3(1.,.5,.26)*pow(max(dot(R,copperDir),0.),12.)*.35;
  float band=.5+.5*sin(vLocal.y*1.7+vLocal.x*.9+uTime*.12);
  vec3 pearl=vec3(.58,.56,.64);
  vec3 teal=vec3(.025,.22,.25);
  vec3 base=mix(pearl,teal,smoothstep(.25,.85,band)*.72);
  base=mix(base,vec3(.62,.36,.22),smoothstep(.7,1.,band)*.22);
  vec3 diffuse=base*(.14+key*.66*vec3(1.,.86,.72)+cool*.38*vec3(.4,.64,.78)+copper*.2*vec3(1.,.55,.32));
  vec3 spec=env*(.12+pow(max(dot(R,normalize(keyDir+coolDir)),0.),24.)*.45);
  spec+=vec3(1.,.84,.64)*pow(max(dot(n,normalize(keyDir+viewDir)),0.),28.)*.25;
  vec3 color=diffuse*.82+spec;
  color+=base*fres*.18;
  vec3 irid=mix(vec3(.12,.46,.5),vec3(.9,.7,.46),smoothstep(.18,.82,.5+.5*dot(n,viewDir)));
  color+=irid*fres*(.14+.08*length(uPointer));
  float dist=length(cameraPosition-vWorld);
  float fog=smoothstep(8.,24.,dist)*.42;
  color=mix(color,vec3(.028,.034,.065),fog);
  gl_FragColor=vec4(color,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`
const apertureVertex = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const apertureFragment = `
uniform float uTime;
varying vec2 vUv;
vec3 pal(float t){
  float phase=clamp(t,0.,1.)*5.4+uTime*.025;
  vec3 ink=vec3(.012,.02,.085);
  vec3 ultra=vec3(.025,.07,.3);
  vec3 turq=vec3(.025,.5,.56);
  vec3 amber=vec3(.95,.57,.2);
  vec3 ivory=vec3(1.,.9,.68);
  vec3 c=mix(ink,ultra,.5+.5*sin(phase));
  float band=pow(max(0.,sin(phase*2.+1.1)),11.);
  c=mix(c,turq,.45+.25*sin(phase*1.3+.4));
  c=mix(c,amber,band*.75);
  c+=ivory*pow(max(0.,sin(phase+.5)),18.)*.22;
  return c;
}
void main(){
  vec2 p=(vUv-.5)*2.;
  float r=length(p);
  if(r>1.) discard;
  vec2 z=p*1.32+vec2(0.,-.015);
  vec2 c=vec2(-.745+.008*sin(uTime*.07),.13+.012*sin(uTime*.11));
  float trap=10.;
  float iter=0.;
  for(int i=0;i<48;i++){
    z=vec2(z.x*z.x-z.y*z.y,2.*z.x*z.y)+c;
    trap=min(trap,abs(length(z)-.38));
    if(dot(z,z)>64.){iter=float(i)+1.-log(log(length(z)))/log(2.);break;}
    iter=float(i);
  }
  float t=clamp(iter/30.,0.,1.);
  vec3 col=pal(t);
  col+=vec3(.95,.62,.25)*exp(-trap*17.)*(.22+.48*t);
  if(iter>=47.) col=vec3(.01,.018,.07)+vec3(.03,.34,.38)*exp(-trap*13.)+vec3(.6,.36,.12)*pow(exp(-trap*13.),2.);
  col*=.72+.28*smoothstep(1.,.58,r);
  col+=vec3(.22,.55,.56)*pow(max(0.,1.-r),3.)*.28;
  gl_FragColor=vec4(col,smoothstep(1.,.93,r));
}
`
function createGalleryEnvironment(): THREE.DataTexture {
  const width = 64
  const height = 32
  const data = new Uint8Array(width * height * 4)
  const sun = new THREE.Vector3(-0.72, 0.28, 0.62).normalize()
  const sky = new THREE.Vector3(0.25, 0.85, -0.45).normalize()
  const east = new THREE.Vector3(0.75, 0.2, -0.3).normalize()
  const floor = new THREE.Vector3(0, -0.75, 0.1).normalize()
  const dir = new THREE.Vector3()
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const theta = (x / (width - 1)) * Math.PI * 2
      const phi = (y / (height - 1)) * Math.PI
      dir.set(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta))
      let r = 0.07 + 0.1 * Math.max(0, -dir.y)
      let g = 0.075 + 0.09 * Math.max(0, -dir.y)
      let b = 0.095 + 0.13 * Math.max(0, -dir.y)
      const s = Math.pow(Math.max(0, dir.dot(sun)), 6) * 2.3
      const k = Math.pow(Math.max(0, dir.dot(sky)), 3) * 0.75
      const e = Math.pow(Math.max(0, dir.dot(east)), 6) * 0.7
      const f = Math.pow(Math.max(0, dir.dot(floor)), 3) * 0.4
      r += s * 1.0 + k * 0.5 + e * 0.55 + f * 0.55
      g += s * 0.72 + k * 0.68 + e * 0.66 + f * 0.42
      b += s * 0.42 + k * 0.95 + e * 0.85 + f * 0.3
      const index = (y * width + x) * 4
      data[index] = Math.min(255, Math.round(Math.pow(Math.min(1, r), 0.4545) * 255))
      data[index + 1] = Math.min(255, Math.round(Math.pow(Math.min(1, g), 0.4545) * 255))
      data[index + 2] = Math.min(255, Math.round(Math.pow(Math.min(1, b), 0.4545) * 255))
      data[index + 3] = 255
    }
  }
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat)
  texture.mapping = THREE.EquirectangularReflectionMapping
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

class TorusKnotCurve extends THREE.Curve<THREE.Vector3> {
  constructor(private R: number, private r: number, private p: number, private q: number) {
    super()
  }

  getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    const a = t * Math.PI * 2 * this.q
    const b = t * Math.PI * 2 * this.p
    const radius = this.R + this.r * Math.cos(a)
    return target.set(radius * Math.cos(b), this.r * Math.sin(a), radius * Math.sin(b))
  }
}

class OffsetKnotCurve extends THREE.Curve<THREE.Vector3> {
  private frames: ReturnType<THREE.Curve<THREE.Vector3>['computeFrenetFrames']>

  constructor(private base: THREE.Curve<THREE.Vector3>, private offset: number, private phase: number, private turns: number) {
    super()
    this.frames = base.computeFrenetFrames(240, true)
  }

  getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    const base = this.base.getPoint(t)
    const scaled = ((t % 1) + 1) % 1 * 240
    const index = Math.min(239, Math.floor(scaled))
    const next = (index + 1) % 240
    const mix = scaled - index
    const normal = this.frames.normals[index].clone().lerp(this.frames.normals[next], mix).normalize()
    const binormal = this.frames.binormals[index].clone().lerp(this.frames.binormals[next], mix).normalize()
    const angle = t * Math.PI * 2 * this.turns + this.phase
    return target.copy(base).addScaledVector(normal, Math.cos(angle) * this.offset).addScaledVector(binormal, Math.sin(angle) * this.offset)
  }
}

class RibCurve extends THREE.Curve<THREE.Vector3> {
  constructor(private radius: number, private height: number) {
    super()
  }

  getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    return target.set(Math.sin(Math.PI * t) * this.radius, (t - 0.5) * this.height, 0)
  }
}

function createGyroidGeometry(resolution = 24, domain = 3.1, scale = 0.42): THREE.BufferGeometry {
  const n = resolution
  const step = (domain * 2) / n
  const side = n + 1
  const values = new Float32Array(side * side * side)
  const field = (x: number, y: number, z: number): number => Math.sin(x) * Math.cos(y) + Math.sin(y) * Math.cos(z) + Math.sin(z) * Math.cos(x)
  const gradient = (x: number, y: number, z: number, target: THREE.Vector3): THREE.Vector3 => target.set(
    Math.cos(x) * Math.cos(y) - Math.sin(z) * Math.sin(x),
    -Math.sin(x) * Math.sin(y) + Math.cos(y) * Math.cos(z),
    -Math.sin(y) * Math.sin(z) + Math.cos(z) * Math.sin(x),
  )
  const coord = (index: number): number => -domain + index * step
  const indexOf = (i: number, j: number, k: number): number => (k * side + j) * side + i
  for (let k = 0; k <= n; k += 1) {
    for (let j = 0; j <= n; j += 1) {
      for (let i = 0; i <= n; i += 1) {
        values[indexOf(i, j, k)] = field(coord(i), coord(j), coord(k))
      }
    }
  }
  const corners: [number, number, number][] = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]]
  const tetrahedra: [number, number, number, number][] = [[0, 1, 3, 7], [0, 1, 5, 7], [0, 2, 3, 7], [0, 2, 6, 7], [0, 4, 5, 7], [0, 4, 6, 7]]
  const edges: [number, number][] = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]
  const positions: number[] = []
  const normals: number[] = []
  const tempNormal = new THREE.Vector3()
  const faceNormal = new THREE.Vector3()
  const e1 = new THREE.Vector3()
  const e2 = new THREE.Vector3()
  const emitTriangle = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, na: THREE.Vector3, nb: THREE.Vector3, nc: THREE.Vector3): void => {
    e1.subVectors(b, a)
    e2.subVectors(c, a)
    faceNormal.crossVectors(e1, e2)
    const smooth = tempNormal.copy(na).add(nb).add(nc)
    if (faceNormal.dot(smooth) < 0) {
      positions.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z)
      normals.push(na.x, na.y, na.z, nc.x, nc.y, nc.z, nb.x, nb.y, nb.z)
    } else {
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z)
      normals.push(na.x, na.y, na.z, nb.x, nb.y, nb.z, nc.x, nc.y, nc.z)
    }
  }
  for (let k = 0; k < n; k += 1) {
    for (let j = 0; j < n; j += 1) {
      for (let i = 0; i < n; i += 1) {
        const cornerPoints: THREE.Vector3[] = []
        const cornerNormals: THREE.Vector3[] = []
        const cornerValues: number[] = []
        for (const [dx, dy, dz] of corners) {
          const x = coord(i + dx)
          const y = coord(j + dy)
          const z = coord(k + dz)
          cornerPoints.push(new THREE.Vector3(x * scale, y * scale, z * scale))
          cornerNormals.push(gradient(x, y, z, new THREE.Vector3()).normalize())
          cornerValues.push(values[indexOf(i + dx, j + dy, k + dz)])
        }
        for (const tet of tetrahedra) {
          const pts: THREE.Vector3[] = []
          const nrm: THREE.Vector3[] = []
          for (const [ea, eb] of edges) {
            const ia = tet[ea]
            const ib = tet[eb]
            const va = cornerValues[ia]
            const vb = cornerValues[ib]
            if ((va >= 0) === (vb >= 0)) continue
            const t = va / (va - vb)
            pts.push(cornerPoints[ia].clone().lerp(cornerPoints[ib], t))
            nrm.push(cornerNormals[ia].clone().lerp(cornerNormals[ib], t).normalize())
          }
          if (pts.length === 3) emitTriangle(pts[0], pts[1], pts[2], nrm[0], nrm[1], nrm[2])
          else if (pts.length === 4) {
            const center = new THREE.Vector3()
            const normalAvg = new THREE.Vector3()
            for (let q = 0; q < 4; q += 1) {
              center.add(pts[q])
              normalAvg.add(nrm[q])
            }
            center.multiplyScalar(0.25)
            normalAvg.normalize()
            const axisX = pts[0].clone().sub(center)
            axisX.addScaledVector(normalAvg, -axisX.dot(normalAvg))
            if (axisX.lengthSq() < 1e-8) axisX.set(1, 0, 0)
            axisX.normalize()
            const axisY = new THREE.Vector3().crossVectors(normalAvg, axisX).normalize()
            const ordered = pts.map((point, q) => {
              const relative = point.clone().sub(center)
              return { point, normal: nrm[q], angle: Math.atan2(relative.dot(axisY), relative.dot(axisX)) }
            }).sort((a, b) => a.angle - b.angle)
            emitTriangle(ordered[0].point, ordered[1].point, ordered[2].point, ordered[0].normal, ordered[1].normal, ordered[2].normal)
            emitTriangle(ordered[0].point, ordered[2].point, ordered[3].point, ordered[0].normal, ordered[2].normal, ordered[3].normal)
          }
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geometry.computeBoundingSphere()
  return geometry
}

function createPetalGeometry(): THREE.BufferGeometry {
  const segU = 18
  const segV = 8
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const rows = segV + 1
  for (let i = 0; i <= segU; i += 1) {
    const u = i / segU
    const width = Math.pow(Math.max(0, Math.sin(Math.PI * u)), 0.72) * 0.34 * (1 - 0.24 * u) + 0.014
    for (let j = 0; j <= segV; j += 1) {
      const v = (j / segV) * 2 - 1
      const x = v * width * (1 - 0.35 * v * v)
      const z = u * 1.15
      const y = 0.48 * Math.sin(u * Math.PI * 0.82) + 0.16 * Math.cos(v * Math.PI * 0.5) * Math.sin(u * Math.PI) - 0.08 * u
      positions.push(x, y, z)
      uvs.push(u, v * 0.5 + 0.5)
    }
  }
  for (let i = 0; i < segU; i += 1) {
    for (let j = 0; j < segV; j += 1) {
      const a = i * rows + j
      const b = a + rows
      indices.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

interface BloomRing {
  mesh: THREE.InstancedMesh
  count: number
  offset: number
  baseTilt: number
  openTilt: number
  scale: number
  length: number
}

interface SeedLevel {
  group: THREE.Group
  phase: number
}

export class Morph extends BaseWorld {
  id = 'morph' as const
  private envTexture: THREE.DataTexture
  private archTextures: THREE.Texture[] = []
  private decorTextures: THREE.Texture[] = []
  private decorAnimated: THREE.ShaderMaterial[] = []
  private gyroidMaterial: THREE.ShaderMaterial
  private apertureMaterial: THREE.ShaderMaterial
  private aperture = new THREE.Group()
  private apertureGlow?: THREE.Mesh
  private bloomGroup = new THREE.Group()
  private bloomRings: BloomRing[] = []
  private bloomCore?: THREE.Mesh
  private bloomDummy = new THREE.Object3D()
  private seedLevels: SeedLevel[] = []
  private sculptureGroups: THREE.Group[] = []
  private hitTargets: THREE.Object3D[] = []
  private pedestalMarble: THREE.MeshStandardMaterial
  private pedestalRose: THREE.MeshStandardMaterial
  private pedestalGold: THREE.MeshStandardMaterial
  private focusTween: { fromTarget: THREE.Vector3; toTarget: THREE.Vector3; fromYaw: number; toYaw: number; fromPitch: number; toPitch: number; fromDistance: number; toDistance: number; elapsed: number; duration: number } | null = null
  private time = 0
  private pointer = new THREE.Vector2()
  private pointerTarget = new THREE.Vector2()
  private frozen = false

  constructor() {
    super()
    this.minDistance = 2.6
    this.maxDistance = 22
    this.panRadius = 11
    this.panCenter.set(0, 2.4, -4.0)
    this.minPitch = -0.6
    this.maxPitch = 1.05
    this.setDefaultPose({ position: [-0.9, 3.6, 14.1], target: [0.25, 2.55, -4.2] })
    this.envTexture = createGalleryEnvironment()
    this.pedestalMarble = new THREE.MeshStandardMaterial({ color: '#f3ede3', roughness: 0.28, metalness: 0.02, envMap: this.envTexture, envMapIntensity: 0.85 })
    this.pedestalRose = new THREE.MeshStandardMaterial({ color: '#c9a7a1', roughness: 0.3, metalness: 0.03, envMap: this.envTexture, envMapIntensity: 0.75 })
    this.pedestalGold = new THREE.MeshStandardMaterial({ color: '#b9924a', roughness: 0.36, metalness: 0.9, envMap: this.envTexture, envMapIntensity: 1.05 })
    this.root.add(new THREE.HemisphereLight('#dfe8f2', '#6a5a48', 0.55))
    const key = new THREE.DirectionalLight('#ffd0a0', 2.2)
    key.position.set(-11, 10, 7)
    key.target.position.set(1.2, 1.0, -3.5)
    this.root.add(key, key.target)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    key.shadow.camera.left = -15
    key.shadow.camera.right = 15
    key.shadow.camera.top = 14
    key.shadow.camera.bottom = -14
    key.shadow.camera.near = 1
    key.shadow.camera.far = 45
    key.shadow.bias = -0.0006
    key.shadow.normalBias = 0.04
    key.shadow.intensity = 0.5
    key.shadow.autoUpdate = false
    key.shadow.needsUpdate = true
    const crossingLight = new THREE.PointLight('#ffd0a0', 14, 20, 2)
    crossingLight.position.set(0, 7, -4.4)
    this.root.add(crossingLight)
    const naveLight = new THREE.PointLight('#ffd8aa', 7.5, 16, 2)
    naveLight.position.set(0, 5.5, 4.7)
    this.root.add(naveLight)
    this.gyroidMaterial = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uPointer: { value: new THREE.Vector2() } }, vertexShader: gyroidVertex, fragmentShader: gyroidFragment, side: THREE.DoubleSide })
    this.apertureMaterial = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader: apertureVertex, fragmentShader: apertureFragment, transparent: true, depthWrite: false, side: THREE.DoubleSide })
    const architecture = buildMorphArchitecture(this.envTexture)
    this.archTextures = architecture.textures
    this.root.add(architecture.group)
    const decor = buildMorphDecor(this.envTexture, architecture.mats)
    this.decorTextures = decor.textures
    this.decorAnimated = decor.animatedMaterials
    this.root.add(decor.group)
    this.configureShadows(architecture.group, architecture.mats, decor.group)
    this.buildSculptures()
  }

  private configureShadows(architecture: THREE.Group, mats: Mats, decor: THREE.Group): void {
    architecture.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (!mesh.isMesh) return
      const material = mesh.material as THREE.Material
      if (material.type === 'MeshBasicMaterial' || material.type === 'ShaderMaterial') return
      mesh.receiveShadow = true
      mesh.castShadow = material === mats.marbleWhite || material === mats.marbleRose || material === mats.marbleSage || material === mats.gold || material === mats.goldBright || material === mats.goldDark
    })
    decor.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (!mesh.isMesh) return
      const material = mesh.material as THREE.Material
      if (material.type === 'MeshBasicMaterial' || material.type === 'ShaderMaterial') return
      mesh.receiveShadow = true
      mesh.castShadow = Boolean((mesh as THREE.InstancedMesh).isInstancedMesh) || material === mats.marbleWhite || material === mats.marbleRose || material === mats.gold || material === mats.goldBright || material === mats.goldDark
    })
  }

  private addPedestal(x: number, yBase: number, z: number, height: number, accent: string, focusId: string, radius = 0.85): void {
    const group = new THREE.Group()
    group.position.set(x, yBase, z)
    group.userData.interaction = { kind: 'focus', id: focusId }
    const body = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.94, radius * 1.04, height * 0.82, 32), this.pedestalMarble)
    body.position.y = height * 0.41
    const base = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.04, radius * 1.16, height * 0.1, 32), this.pedestalRose)
    base.position.y = height * 0.05
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.02, radius * 0.98, height * 0.08, 32), this.pedestalMarble)
    cap.position.y = height * 0.96
    const band = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.96, 0.028, 8, 48), this.pedestalGold)
    band.rotation.x = Math.PI / 2
    band.position.y = height * 0.86
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.9, 0.022, 6, 56), new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.5, roughness: 0.35, metalness: 0.5 }))
    ring.rotation.x = Math.PI / 2
    ring.position.y = height + 0.02
    group.add(body, base, cap, band, ring)
    for (const child of group.children) {
      const mesh = child as THREE.Mesh
      if (mesh.isMesh && mesh.material) {
        mesh.castShadow = true
        mesh.receiveShadow = true
      }
    }
    this.root.add(group)
    this.hitTargets.push(group)
  }

  private buildSculptures(): void {
    this.addPedestal(-7.9, 0, -4.4, 0.95, '#5fc3c4', 'sculpture-gyroid', 0.88)
    this.addPedestal(7.9, 0, -4.4, 0.95, '#d58d62', 'sculpture-knot', 0.88)
    this.addPedestal(0, 0, -4.4, 0.9, '#9f8bd8', 'sculpture-bloom', 1.02)
    this.addPedestal(1.25, 1.5, -13.4, 0.75, '#e7c48b', 'sculpture-seed', 0.86)
    this.buildGyroid()
    this.buildKnot()
    this.buildBloom()
    this.buildSeed()
  }

  private registerFocus(group: THREE.Group, id: string, cast = true): void {
    group.userData.interaction = { kind: 'focus', id }
    group.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (!mesh.isMesh) return
      const material = mesh.material as THREE.Material & { transparent?: boolean; opacity?: number }
      if (material.transparent || material.opacity === 0 || material.type === 'MeshBasicMaterial' || material.type === 'ShaderMaterial') return
      mesh.receiveShadow = true
      if (cast) mesh.castShadow = true
    })
    this.sculptureGroups.push(group)
    this.hitTargets.push(group)
    this.root.add(group)
  }

  private buildGyroid(): void {
    const group = new THREE.Group()
    group.position.set(-7.9, 1.5, -4.4)
    group.rotation.y = 0.35
    group.scale.setScalar(0.95)
    const mesh = new THREE.Mesh(createGyroidGeometry(), this.gyroidMaterial)
    group.add(mesh)
    this.registerFocus(group, 'sculpture-gyroid', false)
  }

  private buildKnot(): void {
    const group = new THREE.Group()
    group.position.set(7.9, 1.55, -4.4)
    const curve = new TorusKnotCurve(0.95, 0.4, 2, 3)
    const pearl = new THREE.MeshPhysicalMaterial({ color: '#d9d1d8', roughness: 0.24, metalness: 0.5, clearcoat: 0.75, clearcoatRoughness: 0.2, envMap: this.envTexture, envMapIntensity: 1.05 })
    const copper = new THREE.MeshPhysicalMaterial({ color: '#c27a56', roughness: 0.3, metalness: 0.65, clearcoat: 0.45, clearcoatRoughness: 0.28, emissive: '#3d1c0d', emissiveIntensity: 0.25, envMap: this.envTexture, envMapIntensity: 1.0 })
    const teal = new THREE.MeshPhysicalMaterial({ color: '#2d7f86', roughness: 0.3, metalness: 0.58, clearcoat: 0.55, clearcoatRoughness: 0.25, emissive: '#0a2d31', emissiveIntensity: 0.3, envMap: this.envTexture, envMapIntensity: 0.95 })
    const main = new THREE.Mesh(new THREE.TubeGeometry(curve, 220, 0.105, 14, true), pearl)
    group.add(main)
    const strandA = new THREE.Mesh(new THREE.TubeGeometry(new OffsetKnotCurve(curve, 0.175, 0.2, 5), 260, 0.026, 6, true), copper)
    const strandB = new THREE.Mesh(new THREE.TubeGeometry(new OffsetKnotCurve(curve, 0.205, Math.PI + 0.4, 5), 260, 0.022, 6, true), teal)
    group.add(strandA, strandB)
    this.registerFocus(group, 'sculpture-knot')
  }

  private buildBloom(): void {
    this.bloomGroup.position.set(0, 2.0, -4.4)
    this.bloomGroup.scale.setScalar(1.25)
    const petalGeometry = createPetalGeometry()
    const pearl = new THREE.MeshPhysicalMaterial({ color: '#ddd4dc', roughness: 0.28, metalness: 0.36, clearcoat: 0.72, clearcoatRoughness: 0.22, side: THREE.DoubleSide, envMap: this.envTexture, envMapIntensity: 1.0 })
    const copper = new THREE.MeshPhysicalMaterial({ color: '#c07a58', roughness: 0.32, metalness: 0.56, clearcoat: 0.5, clearcoatRoughness: 0.28, side: THREE.DoubleSide, emissive: '#3a190c', emissiveIntensity: 0.2, envMap: this.envTexture, envMapIntensity: 0.95 })
    const teal = new THREE.MeshPhysicalMaterial({ color: '#2e7b82', roughness: 0.3, metalness: 0.58, clearcoat: 0.55, clearcoatRoughness: 0.26, side: THREE.DoubleSide, emissive: '#0a2b30', emissiveIntensity: 0.28, envMap: this.envTexture, envMapIntensity: 0.95 })
    const lavender = new THREE.MeshPhysicalMaterial({ color: '#9e8fc6', roughness: 0.33, metalness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.28, side: THREE.DoubleSide, envMap: this.envTexture, envMapIntensity: 0.9 })
    const specs: { count: number; offset: number; material: THREE.Material; baseTilt: number; openTilt: number; scale: number; length: number }[] = [
      { count: 6, offset: 0.2, material: copper, baseTilt: -0.78, openTilt: 0.48, scale: 0.84, length: 0.84 },
      { count: 8, offset: 0.42, material: lavender, baseTilt: -0.46, openTilt: 0.56, scale: 1.0, length: 1.0 },
      { count: 10, offset: 0.12, material: teal, baseTilt: -0.14, openTilt: 0.52, scale: 1.12, length: 1.1 },
      { count: 10, offset: 0.43, material: pearl, baseTilt: 0.02, openTilt: 0.44, scale: 1.2, length: 1.18 },
    ]
    for (const spec of specs) {
      const mesh = new THREE.InstancedMesh(petalGeometry, spec.material, spec.count)
      mesh.frustumCulled = false
      this.bloomGroup.add(mesh)
      this.bloomRings.push({ mesh, count: spec.count, offset: spec.offset, baseTilt: spec.baseTilt, openTilt: spec.openTilt, scale: spec.scale, length: spec.length })
    }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.15, 1.05, 10), new THREE.MeshStandardMaterial({ color: '#1e4c52', roughness: 0.4, metalness: 0.55, envMap: this.envTexture, envMapIntensity: 0.6 }))
    stem.position.y = -0.78
    this.bloomGroup.add(stem)
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.27, 2), new THREE.MeshPhysicalMaterial({ color: '#e7c28a', roughness: 0.26, metalness: 0.45, clearcoat: 0.65, emissive: '#7d451c', emissiveIntensity: 0.55, envMap: this.envTexture, envMapIntensity: 1.0 }))
    core.position.y = -0.18
    this.bloomGroup.add(core)
    this.bloomCore = core
    this.updateBloom(0.55)
    this.registerFocus(this.bloomGroup, 'sculpture-bloom')
  }

  private updateBloom(open: number): void {
    const clamped = clamp(open, 0.1, 1)
    for (const ring of this.bloomRings) {
      for (let i = 0; i < ring.count; i += 1) {
        const angle = (i / ring.count) * Math.PI * 2 + ring.offset
        const tilt = ring.baseTilt + clamped * ring.openTilt
        this.bloomDummy.position.set(0, -0.3, 0)
        this.bloomDummy.rotation.set(tilt, angle, 0, 'YXZ')
        this.bloomDummy.scale.set(ring.scale, ring.scale, ring.length * (0.93 + clamped * 0.1))
        this.bloomDummy.updateMatrix()
        ring.mesh.setMatrixAt(i, this.bloomDummy.matrix)
      }
      ring.mesh.instanceMatrix.needsUpdate = true
    }
  }

  private buildSeed(): void {
    const seed = new THREE.Group()
    seed.position.set(1.25, 3.57, -13.4)
    seed.scale.setScalar(1.05)
    const copper = new THREE.MeshPhysicalMaterial({ color: '#c27d59', roughness: 0.3, metalness: 0.62, clearcoat: 0.5, clearcoatRoughness: 0.25, emissive: '#35170b', emissiveIntensity: 0.22, envMap: this.envTexture, envMapIntensity: 1.0 })
    const pearl = new THREE.MeshPhysicalMaterial({ color: '#d7d0da', roughness: 0.28, metalness: 0.42, clearcoat: 0.68, clearcoatRoughness: 0.22, envMap: this.envTexture, envMapIntensity: 1.0 })
    const teal = new THREE.MeshPhysicalMaterial({ color: '#2d7b82', roughness: 0.3, metalness: 0.56, clearcoat: 0.55, clearcoatRoughness: 0.26, emissive: '#0a2c31', emissiveIntensity: 0.28, envMap: this.envTexture, envMapIntensity: 0.95 })
    const levels: { count: number; radius: number; height: number; thickness: number; material: THREE.Material }[] = [
      { count: 8, radius: 1.05, height: 2.6, thickness: 0.042, material: copper },
      { count: 6, radius: 0.82, height: 2.2, thickness: 0.032, material: pearl },
      { count: 4, radius: 0.6, height: 1.78, thickness: 0.025, material: teal },
      { count: 3, radius: 0.4, height: 1.36, thickness: 0.02, material: copper },
    ]
    levels.forEach((level, index) => {
      const group = new THREE.Group()
      const ribGeometry = new THREE.TubeGeometry(new RibCurve(level.radius, level.height), 32, level.thickness, 7, false)
      const start = (-25 * Math.PI) / 180
      const end = (205 * Math.PI) / 180
      for (let i = 0; i < level.count; i += 1) {
        const angle = start + (i / Math.max(1, level.count - 1)) * (end - start)
        const rib = new THREE.Mesh(ribGeometry, level.material)
        rib.rotation.y = angle
        group.add(rib)
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(level.radius, level.thickness * 0.65, 6, 56), level.material)
      ring.rotation.x = Math.PI / 2
      group.add(ring)
      const finialGeometry = new THREE.SphereGeometry(0.075 - index * 0.01, 10, 8)
      const top = new THREE.Mesh(finialGeometry, level.material)
      top.position.y = level.height / 2
      const bottom = new THREE.Mesh(finialGeometry, level.material)
      bottom.position.y = -level.height / 2
      group.add(top, bottom)
      seed.add(group)
      this.seedLevels.push({ group, phase: index * 1.15 })
    })
    this.buildAperture()
    seed.add(this.aperture)
    this.registerFocus(seed, 'sculpture-seed')
  }

  private buildAperture(): void {
    this.aperture.position.set(0, 0.05, 0.68)
    const arcMaterial = new THREE.MeshPhysicalMaterial({ color: '#c0b8cc', roughness: 0.28, metalness: 0.42, clearcoat: 0.68, clearcoatRoughness: 0.22, envMap: this.envTexture, envMapIntensity: 1.0 })
    const tealMaterial = new THREE.MeshPhysicalMaterial({ color: '#4f858b', roughness: 0.32, metalness: 0.52, clearcoat: 0.45, clearcoatRoughness: 0.3, envMap: this.envTexture, envMapIntensity: 0.9 })
    const arcs: [number, number, number, THREE.Material][] = [
      [0.84, 2.0, 1.18, arcMaterial],
      [0.9, 1.5, -1.05, tealMaterial],
      [0.78, 1.2, 2.82, arcMaterial],
    ]
    for (const [radius, arc, rotation, material] of arcs) {
      const fold = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.058, 8, 44, arc), material)
      fold.rotation.z = rotation
      fold.scale.z = 0.65
      fold.position.z = 0.02
      this.aperture.add(fold)
    }
    const shardGeometry = new THREE.ConeGeometry(0.085, 0.34, 5)
    for (let i = 0; i < 6; i += 1) {
      const angle = 0.55 + i * 1.08
      const shard = new THREE.Mesh(shardGeometry, i % 2 ? tealMaterial : arcMaterial)
      shard.position.set(Math.cos(angle) * 0.94, Math.sin(angle) * 0.94, -0.03 + 0.04 * Math.sin(angle * 2))
      shard.scale.set(0.62, 0.75 + 0.25 * Math.sin(i * 2.1), 0.2)
      shard.rotation.z = angle - Math.PI / 2 + 0.28 * Math.sin(i * 1.7)
      this.aperture.add(shard)
    }
    const ringTeal = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.024, 10, 80), new THREE.MeshStandardMaterial({ color: '#1b5b61', emissive: '#0a2e32', emissiveIntensity: 0.7, metalness: 0.78, roughness: 0.24 }))
    const ringGold = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.012, 8, 80), new THREE.MeshStandardMaterial({ color: '#a89678', emissive: '#5d4526', emissiveIntensity: 0.3, metalness: 0.82, roughness: 0.24 }))
    ringTeal.position.z = 0.08
    ringGold.position.z = 0.055
    this.aperture.add(ringTeal, ringGold)
    const disk = new THREE.Mesh(new THREE.CircleGeometry(0.58, 72), this.apertureMaterial)
    disk.position.z = 0.045
    this.aperture.add(disk)
    const glow = makeGlow('#3da9a8', 2.5, 0.18)
    glow.position.z = -0.2
    this.aperture.add(glow)
    this.apertureGlow = glow
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.92, 16, 10), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))
    this.aperture.add(hit)
    this.aperture.userData.portalId = 'aperture'
    this.portals.push({ id: 'aperture', target: 'abyss', label: 'Enter the patterned aperture', shortLabel: 'Patterned aperture', anchor: new THREE.Vector3(1.25, 3.62, -12.69), color: '#3f9fa5', motif: 'aperture', object: this.aperture })
  }

  hitTest(raycaster: THREE.Raycaster): Interaction | null {
    const hits = raycaster.intersectObjects(this.hitTargets, true)
    for (const hit of hits) {
      let object: THREE.Object3D | null = hit.object
      while (object && object !== this.root) {
        const data = object.userData as { interaction?: Interaction; portalId?: string }
        if (data.interaction) return data.interaction
        if (data.portalId) {
          const portal = this.portals.find((item) => item.id === data.portalId)
          if (portal) return { kind: 'portal', portal }
        }
        object = object.parent
      }
    }
    return null
  }

  private clampTarget(): void {
    this.target.x = clamp(this.target.x, -9.4, 9.4)
    this.target.y = clamp(this.target.y, 0.9, 4.8)
    this.target.z = clamp(this.target.z, -13.2, 12.5)
  }

  private maxXAt(z: number): number {
    if (z >= -9.3) return 4.2
    if (z >= -9.9) return 4.2 + (2.9 - 4.2) * ((-9.3 - z) / 0.6)
    return 2.9
  }

  private minYAt(z: number): number {
    if (z >= -10) return 0.95
    return 0.95 + 1.5 * clamp((-10 - z) / 2.2, 0, 1)
  }

  private yMaxAt(z: number): number {
    return z < -9.3 ? 5.7 : 5.25
  }

  private insideCorridor(x: number, y: number, z: number): boolean {
    if (z < -11.6 || z > 14.2) return false
    if (Math.abs(x) > this.maxXAt(z)) return false
    return y >= this.minYAt(z) && y <= this.yMaxAt(z)
  }

  private hitsBloom(x: number, y: number, z: number): boolean {
    return y < 3.15 && Math.hypot(x, z + 4.4) < 1.7
  }

  private freeSpot(x: number, y: number, z: number): boolean {
    return this.insideCorridor(x, y, z) && !this.hitsBloom(x, y, z)
  }

  private clampToCorridor(point: THREE.Vector3): THREE.Vector3 {
    const z = clamp(point.z, -11.6, 14.2)
    const maxX = this.maxXAt(z)
    return new THREE.Vector3(clamp(point.x, -maxX, maxX), clamp(point.y, this.minYAt(z), this.yMaxAt(z)), z)
  }

  protected applyCamera(): void {
    if (!this.camera) return
    this.clampTarget()
    const cp = Math.cos(this.pitch)
    const dir = new THREE.Vector3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp)
    const ideal = this.target.clone().addScaledVector(dir, this.distance)
    const targetFree = this.freeSpot(this.target.x, this.target.y, this.target.z)
    if (targetFree) {
      if (this.freeSpot(ideal.x, ideal.y, ideal.z)) {
        this.camera.position.copy(ideal)
      } else {
        let lo = 0
        let hi = this.distance
        for (let i = 0; i < 14; i += 1) {
          const mid = (lo + hi) / 2
          if (this.freeSpot(this.target.x + dir.x * mid, this.target.y + dir.y * mid, this.target.z + dir.z * mid)) lo = mid
          else hi = mid
        }
        this.camera.position.copy(this.target).addScaledVector(dir, lo)
      }
    } else {
      this.camera.position.copy(this.clampToCorridor(ideal))
    }
    if (this.camera.position.y < 3.15) {
      const dx = this.camera.position.x
      const dz = this.camera.position.z + 4.4
      const r = Math.hypot(dx, dz)
      if (r < 1.7 && r > 0.0001) {
        const scale = 1.7 / r
        this.camera.position.x = dx * scale
        this.camera.position.z = -4.4 + dz * scale
      }
    }
    this.camera.lookAt(this.target)
    this.camera.updateMatrixWorld()
  }

  drag(dx: number, dy: number, camera: THREE.PerspectiveCamera): void {
    this.focusTween = null
    super.drag(dx, dy, camera)
  }

  pan(dx: number, dy: number, camera: THREE.PerspectiveCamera): void {
    this.focusTween = null
    super.pan(dx, dy, camera)
    this.applyCamera()
  }

  zoom(delta: number, x: number, y: number, camera: THREE.PerspectiveCamera): void {
    this.focusTween = null
    super.zoom(delta, x, y, camera)
  }

  move(amount: number, camera: THREE.PerspectiveCamera): void {
    this.camera = camera
    this.focusTween = null
    const forward = this.target.clone().sub(camera.position)
    if (forward.lengthSq() < 0.0001) return
    this.target.addScaledVector(forward.normalize(), amount)
    const offset = this.target.clone().sub(this.panCenter)
    if (offset.length() > this.panRadius) this.target.copy(this.panCenter).add(offset.setLength(this.panRadius))
    this.applyCamera()
  }

  focusOn(id: string): string {
    const sculpture = MORPH_SCULPTURES.find((item) => item.id === id || item.id === `sculpture-${id}`)
    if (!sculpture || !this.camera) return ''
    const target = new THREE.Vector3(...sculpture.focus.target)
    const offset = new THREE.Vector3(...sculpture.focus.position).sub(target)
    const distance = clamp(offset.length(), this.minDistance, this.maxDistance)
    this.focusTween = {
      fromTarget: this.target.clone(),
      toTarget: target,
      fromYaw: this.yaw,
      toYaw: Math.atan2(offset.x, offset.z),
      fromPitch: this.pitch,
      toPitch: clamp(Math.asin(clamp(offset.y / Math.max(0.001, offset.length()), -1, 1)), this.minPitch, this.maxPitch),
      fromDistance: this.distance,
      toDistance: distance,
      elapsed: 0,
      duration: 1.25,
    }
    return sculpture.name
  }

  getSculpture(id: string): MorphSculpture | undefined {
    return MORPH_SCULPTURES.find((item) => item.id === id || item.id === `sculpture-${id}`)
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

  getProximityHint(camera: THREE.PerspectiveCamera): string {
    const portal = this.portals[0]
    if (portal && camera.position.distanceTo(portal.anchor) < 3.8 && isOnScreen(portal.anchor, camera)) return 'Enter the patterned aperture'
    for (const sculpture of MORPH_SCULPTURES) {
      const group = this.sculptureGroups.find((item) => item.userData.interaction?.id === sculpture.id)
      if (group && camera.position.distanceTo(group.position) < 3.6 && isOnScreen(group.position, camera)) return sculpture.prompt
    }
    if (this.frozen) return 'Forms held · click to release'
    return ''
  }

  setPointer(normalizedX: number, normalizedY = 0): void {
    this.pointerTarget.set(clamp(normalizedX, -1, 1), clamp(normalizedY, -1, 1))
  }

  toggleFreeze(): boolean {
    this.frozen = !this.frozen
    return this.frozen
  }

  dispose(): void {
    this.archTextures.forEach((texture) => texture.dispose())
    this.decorTextures.forEach((texture) => texture.dispose())
    this.archTextures = []
    this.decorTextures = []
    this.envTexture.dispose()
    super.dispose()
  }

  update(dt: number, elapsed: number, camera: THREE.PerspectiveCamera): void {
    super.update(dt, elapsed, camera)
    if (!this.frozen && !this.reducedMotion) this.time += dt
    const target = this.reducedMotion ? new THREE.Vector2() : this.pointerTarget
    this.pointer.lerp(target, Math.min(1, dt * 4))
    this.gyroidMaterial.uniforms.uTime.value = this.time
    this.gyroidMaterial.uniforms.uPointer.value.copy(this.pointer)
    this.apertureMaterial.uniforms.uTime.value = this.time
    for (const material of this.decorAnimated) material.uniforms.uTime.value = this.time
    this.advanceFocusTween(dt)
    if (this.bloomCore) this.bloomCore.scale.setScalar(1 + Math.sin(this.time * 1.1) * 0.05)
    let proximity = 0
    if (!this.reducedMotion && !this.frozen) {
      const ndc = this.bloomGroup.position.clone().project(camera)
      const dx = this.pointer.x - ndc.x
      const dy = this.pointer.y - ndc.y
      proximity = Math.exp(-(dx * dx + dy * dy) * 2.6) * this.pointer.length()
    }
    const open = 0.52 + 0.24 * Math.sin(this.time * 0.28) + proximity * 0.18
    this.updateBloom(open)
    for (const level of this.seedLevels) {
      level.group.rotation.y = this.reducedMotion || this.frozen ? 0 : Math.sin(this.time * 0.24 + level.phase) * 0.055
      const breathe = this.reducedMotion || this.frozen ? 1 : 1 + Math.sin(this.time * 0.36 + level.phase) * 0.012
      level.group.scale.setScalar(breathe)
    }
    this.aperture.rotation.z = this.reducedMotion || this.frozen ? 0 : Math.sin(this.time * 0.16) * 0.025
    if (this.apertureGlow) {
      const near = Math.max(0, 1 - camera.position.distanceTo(this.portals[0].anchor) / 4.5)
      this.apertureGlow.scale.setScalar(1 + near * 0.12)
      ;(this.apertureGlow.material as THREE.ShaderMaterial).uniforms.uIntensity.value = 0.15 + near * 0.12
    }
    for (const group of this.sculptureGroups) {
      if (group.userData.interaction?.id === 'sculpture-knot' && !this.reducedMotion && !this.frozen) group.rotation.y += dt * 0.09
    }
  }
}
