import * as THREE from 'three'
import { BaseWorld } from '../engine/BaseWorld'
import { SeededRandom, clamp, easeInOut } from '../engine/random'
import { isOnScreen } from '../engine/math'
import { emissive, makeGlow } from '../engine/visuals'

const skyVertex = `varying vec3 vDirection;void main(){vDirection=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`
const skyFragment = `
varying vec3 vDirection;
uniform float uTime;
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 p){vec3 i=floor(p);vec3 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float v=0.;float a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.04+vec3(7.1,3.2,5.7);a*=.5;}return v;}
void main(){
  vec3 d=normalize(vDirection);
  vec3 p=d*2.45;
  float warp=fbm(p*1.25+vec3(0.,uTime*.004,0.));
  vec3 q=p+vec3(warp*2.0,warp*1.35,-warp*.8);
  float cloud=fbm(q*1.4+vec3(1.7,.3,4.1));
  float detail=fbm(q*3.8+vec3(3.1,7.2,1.4));
  float s=d.x*.82-d.y*.57;
  float band=exp(-pow((s+.27+.11*sin(d.z*2.4+1.0))*2.6,2.));
  float heightMask=smoothstep(-.36,.36,d.y*.95-d.x*.62+.12*sin(d.z*2.2));
  float depthMask=1.-smoothstep(-.45,.25,d.z);
  float density=smoothstep(.36,.7,cloud*.72+detail*.28)*band*heightMask*depthMask;
  vec3 q2=q*1.7+vec3(5.2,2.7,1.3);
  float cloud2=fbm(q2+vec3(0.,uTime*.003,0.));
  float density2=smoothstep(.4,.74,cloud2)*exp(-pow((s+.08)*2.9,2.))*heightMask*depthMask;
  float dust=fbm(q*2.3+vec3(8.3,2.1,4.7));
  float lane=exp(-pow((s+.36+.13*sin(d.y*4.0+d.z*2.0))*4.4,2.));
  float dustMask=smoothstep(.38,.62,dust)*lane*heightMask*depthMask;
  vec3 bg=vec3(.003,.005,.022);
  vec3 cool=mix(vec3(.025,.07,.28),vec3(.03,.48,.64),smoothstep(.26,.76,detail));
  vec3 violet=vec3(.19,.075,.38);
  vec3 emission1=(cool*density+violet*density*.42)*1.12;
  float warmBand=pow(smoothstep(.5,.82,cloud),1.7)*band*heightMask*depthMask;
  vec3 warm=vec3(1.,.5,.2)*warmBand*.95;
  vec3 emission2=mix(vec3(.025,.14,.28),vec3(.32,.16,.42),smoothstep(.3,.8,cloud2))*density2*.46;
  vec3 absorb=exp(-dustMask*vec3(4.2,4.6,3.8));
  vec3 col=bg+emission1*absorb+emission2*absorb*.85+warm*absorb;
  col+=vec3(.015,.022,.05)*smoothstep(-.2,.8,-d.y)*.3;
  gl_FragColor=vec4(col,1.);
}
`
const starVertex = `
attribute float aSize;
attribute float aTwinkle;
attribute float aBright;
attribute vec3 aColor;
uniform float uTime;
varying vec3 vColor;
varying float vAlpha;
void main(){
  vec4 mv=modelViewMatrix*vec4(position,1.);
  float tw=.88+.12*sin(uTime*(.25+aTwinkle*.45)+aTwinkle*37.);
  gl_PointSize=clamp(aSize*(230./max(1.,-mv.z)),.62,aBright>.5?6.2:3.1);
  gl_Position=projectionMatrix*mv;
  vColor=aColor;
  vAlpha=tw;
}
`
const starFragment = `
varying vec3 vColor;
varying float vAlpha;
void main(){
  vec2 p=gl_PointCoord-.5;
  float d=length(p);
  float core=exp(-d*d*42.);
  float halo=exp(-d*d*9.)*.22;
  float a=(core+halo)*vAlpha;
  if(a<.008) discard;
  gl_FragColor=vec4(vColor*(.82+core*.45),a);
}
`
const galaxyVertex = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const galaxyFragment = `
varying vec2 vUv;
uniform float uTime;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 p=(vUv-.5)*vec2(12.,7.6);
  float ca=cos(-.24),sa=sin(-.24);
  p=mat2(ca,-sa,sa,ca)*p;
  p.y/=0.42;
  float r=length(p);
  float a=atan(p.y,p.x);
  float phase=2.0*a-5.2*log(r+.18)+uTime*.012;
  float arms=pow(.5+.5*cos(phase),2.4);
  float falloff=exp(-r*.72);
  float disk=smoothstep(.04,.42,r)*smoothstep(5.8,1.1,r);
  float core=exp(-r*r*1.1)*1.1;
  float dust=.5+.5*sin(phase+2.35);
  float lanes=1.-.68*smoothstep(.45,.95,dust)*smoothstep(.35,1.2,r);
  float grain=.72+.28*noise(vec2(r*3.2,a*2.4+uTime*.01));
  float intensity=(arms*falloff*1.1+core)*disk*lanes*grain;
  vec3 warm=vec3(1.,.78,.48);
  vec3 cool=vec3(.36,.62,.9);
  vec3 violet=vec3(.55,.42,.85);
  vec3 col=mix(warm,cool,smoothstep(.25,2.6,r));
  col=mix(col,violet,smoothstep(1.2,3.4,r)*.35);
  gl_FragColor=vec4(col*intensity*1.02,1.);
}
`

function createEnvironmentTexture(): THREE.DataTexture {
  const width = 64
  const height = 32
  const data = new Uint8Array(width * height * 4)
  const warm = new THREE.Vector3(-0.45, 0.62, 0.55).normalize()
  const cool = new THREE.Vector3(0.62, 0.22, -0.45).normalize()
  const direction = new THREE.Vector3()
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const u = x / (width - 1)
      const v = y / (height - 1)
      const theta = u * Math.PI * 2
      const phi = v * Math.PI
      direction.set(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta))
      const horizon = Math.exp(-Math.pow((v - 0.52) * 4.2, 2))
      let r = 0.025 + 0.025 * horizon + 0.03 * Math.max(0, direction.y)
      let g = 0.045 + 0.13 * horizon + 0.07 * Math.max(0, direction.y)
      let b = 0.11 + 0.18 * horizon + 0.08 * Math.max(0, -direction.y)
      const warmLobe = Math.pow(Math.max(0, direction.dot(warm)), 14) * 1.5
      const coolLobe = Math.pow(Math.max(0, direction.dot(cool)), 10) * 0.9
      r += warmLobe * 1.0 + coolLobe * 0.12
      g += warmLobe * 0.72 + coolLobe * 0.56
      b += warmLobe * 0.4 + coolLobe * 0.68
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

function createCrystalGeometry(radius: number, height: number, sides: number, seed: number): THREE.BufferGeometry {
  const random = new SeededRandom(seed)
  const topY = height * 0.28
  const bottomY = -height * 0.3
  const upper: THREE.Vector3[] = []
  const lower: THREE.Vector3[] = []
  for (let i = 0; i < sides; i += 1) {
    const angle = (i / sides) * Math.PI * 2 + random.range(-0.08, 0.08)
    upper.push(new THREE.Vector3(Math.cos(angle) * radius * random.range(0.82, 1.02), topY + random.range(-0.04, 0.04) * height, Math.sin(angle) * radius * random.range(0.82, 1.02)))
    const lowerAngle = angle + random.range(-0.06, 0.06)
    lower.push(new THREE.Vector3(Math.cos(lowerAngle) * radius * random.range(0.88, 1.08), bottomY + random.range(-0.04, 0.04) * height, Math.sin(lowerAngle) * radius * random.range(0.88, 1.08)))
  }
  const top = new THREE.Vector3(random.range(-0.04, 0.04) * radius, height / 2, random.range(-0.04, 0.04) * radius)
  const bottom = new THREE.Vector3(random.range(-0.04, 0.04) * radius, -height / 2, random.range(-0.04, 0.04) * radius)
  const triangles: THREE.Vector3[] = []
  for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides
    triangles.push(top.clone(), upper[i].clone(), upper[j].clone())
    triangles.push(upper[i].clone(), lower[i].clone(), upper[j].clone())
    triangles.push(upper[j].clone(), lower[i].clone(), lower[j].clone())
    triangles.push(bottom.clone(), lower[j].clone(), lower[i].clone())
  }
  const positions = new Float32Array(triangles.length * 3)
  triangles.forEach((point, index) => positions.set([point.x, point.y, point.z], index * 3))
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.computeVertexNormals()
  return geometry
}

interface ShardConfig {
  geometry: number
  position: [number, number, number]
  rotation: [number, number, number]
  scale: [number, number, number]
  material: number
  edges?: boolean
}

export interface CosmosPointOfInterest {
  id: string
  title: string
  body: string
  prompt: string
  position: [number, number, number]
  hintRadius: number
  focus?: { position: [number, number, number]; target: [number, number, number] }
}

export const COSMOS_POIS: CosmosPointOfInterest[] = [
  { id: 'galaxy', title: 'The Distant Spiral', body: 'A slow storm of old gold and young blue, turning far beyond the relic.', prompt: 'Observe the distant spiral', position: [-6.2, 3.25, -29], hintRadius: 6 },
  { id: 'nursery', title: 'The Quiet Nursery', body: 'A loose cluster of young stars drifting together through the blue dust.', prompt: 'Observe the quiet star nursery', position: [-8.6, 0.8, -22], hintRadius: 5 },
  { id: 'shards', title: 'The Drifting Shards', body: 'Broken facets of the same crystal, still singing with a faint amber pulse.', prompt: 'Observe the drifting crystal shards', position: [5.2, -2.6, -5.2], hintRadius: 4 },
  { id: 'ring', title: 'The Listening Ring', body: 'A thin luminous anomaly circling a point where the nebula grows unusually still.', prompt: 'Observe the luminous anomaly', position: [-4.4, -2.4, -11.2], hintRadius: 4.5 },
  { id: 'aurora', title: 'The Aurora Veil', body: 'A slow storm of emerald, turquoise, lavender and violet light folds across the upper sky. The stars remain visible through its translucent curtains.', prompt: 'Watch the aurora veil', position: [-2.6, 5.4, -20.5], hintRadius: 6.5, focus: { position: [-1.2, 2.3, 9.2], target: [-1.6, 3.9, -2.0] } },
]

const auroraVertex = `
uniform float uTime;
uniform float uLayer;
varying vec2 vUv;
void main(){
  vUv=uv;
  vec3 p=position;
  p.z+=sin(p.x*.18+uTime*.045+uLayer*1.7)*.7+cos(p.y*.22-uTime*.035+uLayer)*.45;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}
`
const auroraFragment = `
uniform float uTime;
uniform float uLayer;
uniform float uOpacity;
uniform float uSeed;
uniform float uHeightScale;
uniform float uCurve;
uniform float uColorShift;
uniform float uPink;
varying vec2 vUv;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.;float a=.5;for(int i=0;i<3;i++){v+=a*noise(p);p=p*2.03+vec2(3.1,1.7);a*=.5;}return v;}
void main(){
  vec2 uv=vUv;
  float edge=smoothstep(0.,.06,uv.x)*smoothstep(1.,.94,uv.x)*smoothstep(0.,.1,uv.y)*smoothstep(1.,.78,uv.y);
  vec3 accum=vec3(0.);
  float alphaAccum=0.;
  for(int i=0;i<3;i++){
    float fi=float(i);
    float seed=uSeed*17.3+uLayer*23.7+fi*8.13;
    float flow=uTime*(.016+fi*.004);
    float start=uLayer<.5?fi*.27:.06+fi*.28;
    float end=uLayer<.5?.46+fi*.27:.42+fi*.28;
    float window=smoothstep(start,start+.12,uv.x)*smoothstep(end,end-.14,uv.x);
    float gapNoise=smoothstep(.2,.56,fbm(vec2(uv.x*5.2+seed*.4+flow*.4,seed*.2+flow*.25)));
    window*=.22+.78*gapNoise;
    if(uLayer>.5&&i==2)window*=.4;
    float big=fbm(vec2(uv.x*2.1+seed+flow*.9,seed*.5+flow*.4));
    float med=fbm(vec2(uv.x*5.2-flow*.5+seed*1.7,seed*.3+flow*.7));
    float base=(uLayer<.5?.27+fi*.07:.23+fi*.08)+uCurve*(.34*(big-.5)+.12*(med-.5)+.075*sin(uv.x*3.8+flow*1.8+seed)+.03*sin(uv.x*8.2-flow*2.6+seed*2.));
    float height=(.33+.2*smoothstep(.25,.8,fbm(vec2(uv.x*3.+seed*1.3,flow*.6+seed)))+fi*.025)*uHeightScale;
    float d=uv.y-base;
    float below=smoothstep(-.036,.01,d);
    float rise=exp(-max(d,0.)/max(height,.06));
    float rayRise=exp(-max(d,0.)/(max(height,.06)*.86));
    float baseGlow=exp(-max(d,0.)*10.);
    float hem=exp(-pow((d-.007)*40.,2.))*(.42+.58*noise(vec2(uv.x*13.+seed,flow*2.1)));
    float drape=.05*sin(uv.y*5.+flow*2.2+seed)+.026*sin(uv.y*11.-flow*3.1+seed*1.4);
    float cx=uv.x+drape+.05*(fbm(vec2(uv.x*3.4+seed,uv.y*2.2-flow*1.2))-.5);
    float rc=cx*132.+fi*31.+seed*5.+8.*noise(vec2(cx*9.+seed,uv.y*1.6-flow*2.))+2.5*sin(cx*5.+flow*1.6+seed)+d*6.*sin(cx*8.+flow*2.);
    float r1=pow(max(0.,sin(rc)),3.5);
    float r2=pow(max(0.,sin(rc*2.17+1.2+2.*noise(vec2(cx*12.,uv.y*2.4-flow*3.)))),6.);
    float r3=pow(max(0.,sin(rc*.53+2.1+3.*noise(vec2(cx*4.,flow)))),3.);
    float rFine=pow(max(0.,sin(rc*3.7+.7+2.5*noise(vec2(cx*18.,uv.y*2.-flow*2.)))),8.);
    float rayMask=.34+.66*smoothstep(.2,.8,fbm(vec2(cx*5.5+seed*.7,flow*1.2+uv.y*.4)));
    float rays=(r1*.5+r2*.32+r3*.3+rFine*.18)*rayMask;
    float fold=fbm(vec2(cx*4.8+seed+flow*.6,uv.y*1.4-flow*.7+seed*.4));
    float foldContrast=.38+.9*fold;
    float density=below*(hem*.4+baseGlow*.26+rays*rayRise*.96+rise*.05)*foldContrast*window;
    density*=1.-smoothstep(.86,1.,uv.y)*.85;
    float hn=clamp(d/max(height,.05)+uColorShift,0.,1.);
    vec3 emerald=vec3(.08,1.,.5);
    vec3 mint=vec3(.72,1.,.84);
    vec3 turquoise=vec3(.06,.74,.84);
    vec3 lavender=vec3(.62,.52,.98);
    vec3 pink=vec3(1.,.46,.8);
    vec3 violet=vec3(.4,.24,.9);
    vec3 c=mix(emerald,turquoise,smoothstep(.1,.42,hn));
    c=mix(c,lavender,smoothstep(.44,.8,hn));
    float pinkMask=smoothstep(.52,.9,hn)*smoothstep(.35,.75,noise(vec2(cx*4.+seed*2.,flow*1.1+seed)));
    c=mix(c,pink,pinkMask*uPink);
    c=mix(c,violet,smoothstep(.8,1.,hn)*.32);
    float brightFold=smoothstep(.55,.9,fold)*(1.-hn*.55);
    c=mix(c,mint,brightFold*.4+hem*.2);
    c*=.86+.3*r1;
    float w=uLayer<.5?.56-fi*.045:.4-fi*.09;
    alphaAccum+=density*w;
    accum+=c*density*w;
  }
  float alpha=clamp(alphaAccum,0.,.58)*edge*uOpacity;
  if(alpha<.003) discard;
  gl_FragColor=vec4(accum/max(alphaAccum,1e-4),alpha);
}
`

const cometTailFragment = `
uniform float uTime;
varying vec2 vUv;
void main(){
  float edge=smoothstep(0.,.4,1.-abs(vUv.y*2.-1.));
  float fade=pow(max(0.,1.-vUv.x),2.0);
  float shimmer=.8+.2*sin(vUv.x*28.-uTime*1.6);
  float alpha=edge*fade*shimmer;
  vec3 col=mix(vec3(1.,.92,.78),vec3(.32,.74,.78),smoothstep(0.,.72,vUv.x));
  gl_FragColor=vec4(col,alpha*.72);
}
`
const cometTailVertex = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`

const SHARDS: ShardConfig[] = [
  { geometry: 0, position: [0.05, 0.04, -0.42], rotation: [0.03, 0.3, 0.05], scale: [1.0, 1.44, 1.0], material: 0, edges: true },
  { geometry: 1, position: [-0.55, 0.02, -0.12], rotation: [0.1, 0.4, -0.38], scale: [0.84, 1.12, 0.84], material: 1 },
  { geometry: 2, position: [0.62, 0.08, -0.08], rotation: [-0.06, -0.2, 0.42], scale: [0.8, 1.06, 0.8], material: 2 },
  { geometry: 1, position: [-0.94, -0.26, -0.34], rotation: [0.18, 0.2, -0.64], scale: [0.64, 0.84, 0.64], material: 0 },
  { geometry: 2, position: [1.0, -0.32, -0.36], rotation: [-0.12, 0.1, 0.66], scale: [0.66, 0.86, 0.66], material: 1 },
  { geometry: 0, position: [-0.62, -0.78, 0.24], rotation: [0.25, -0.1, -0.46], scale: [0.6, 0.74, 0.6], material: 2 },
  { geometry: 1, position: [0.66, -0.82, 0.2], rotation: [-0.2, 0.15, 0.5], scale: [0.58, 0.72, 0.58], material: 0 },
  { geometry: 2, position: [-0.3, 0.86, 0.02], rotation: [0.08, 0.3, -0.24], scale: [0.5, 0.74, 0.5], material: 1 },
  { geometry: 0, position: [0.36, 0.9, -0.04], rotation: [-0.05, -0.2, 0.28], scale: [0.46, 0.68, 0.46], material: 0 },
  { geometry: 1, position: [-0.2, -1.02, 0.06], rotation: [0.12, 0.2, -0.12], scale: [0.44, 0.58, 0.44], material: 1 },
  { geometry: 2, position: [0.22, -1.03, -0.08], rotation: [-0.1, -0.2, 0.16], scale: [0.42, 0.56, 0.42], material: 2 },
  { geometry: 0, position: [0.28, 0.56, -0.66], rotation: [0.2, 0.4, 0.3], scale: [0.52, 0.92, 0.52], material: 3 },
]

export class Cosmos extends BaseWorld {
  id = 'cosmos' as const
  private artifact = new THREE.Group()
  private sky?: THREE.Mesh
  private starMaterial?: THREE.ShaderMaterial
  private skyMaterial?: THREE.ShaderMaterial
  private galaxyMaterial?: THREE.ShaderMaterial
  private galaxyMeshes: THREE.Mesh[] = []
  private nurseryGroup?: THREE.Group
  private ringGroup?: THREE.Group
  private shards: { group: THREE.Group; base: THREE.Vector3; phase: number; speed: number }[] = []
  private poiTween: { fromTarget: THREE.Vector3; toTarget: THREE.Vector3; fromYaw?: number; toYaw?: number; fromPitch?: number; toPitch?: number; fromDistance?: number; toDistance?: number; elapsed: number; duration: number } | null = null
  private auroraGroup = new THREE.Group()
  private auroraMaterials: THREE.ShaderMaterial[] = []
  private comet?: THREE.Group
  private cometDust?: THREE.Points
  private cometMaterial?: THREE.ShaderMaterial
  private crystalClusters: { group: THREE.Group; phase: number }[] = []
  private halo?: THREE.Mesh
  private heartGlow?: THREE.Mesh
  private envTexture?: THREE.DataTexture
  private random = new SeededRandom(25)

  constructor() {
    super()
    this.minDistance = 4.5
    this.maxDistance = 15
    this.panRadius = 5.5
    this.panCenter.set(0, 0, -2.5)
    this.setDefaultPose({ position: [0, 0.8, 10.5], target: [0, 0, 0] })
    this.envTexture = createEnvironmentTexture()
    this.buildSky()
    this.buildStars()
    this.buildGalaxy()
    this.buildArtifact()
    this.buildPointsOfInterest()
    this.buildCrystalClusters()
    this.buildComet()
    this.buildAurora()
    const ambient = new THREE.HemisphereLight('#566bb0', '#070817', 0.9)
    this.root.add(ambient)
    const key = new THREE.DirectionalLight('#f3cf91', 2.6)
    key.position.set(-4, 6, 7)
    this.root.add(key)
    const fill = new THREE.PointLight('#36c6c4', 14, 11, 2)
    fill.position.set(2.4, 0.3, 2.2)
    this.root.add(fill)
    const heart = new THREE.PointLight('#ffad55', 7, 5, 2)
    heart.position.set(2.15, 0.18, 1.0)
    this.root.add(heart)
  }

  private buildSky(): void {
    this.skyMaterial = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader: skyVertex, fragmentShader: skyFragment, side: THREE.BackSide, depthWrite: false })
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(70, 40, 24), this.skyMaterial)
    this.sky.renderOrder = -10
    this.root.add(this.sky)
  }

  private buildStars(): void {
    const layers = [
      { count: 1650, min: 45, max: 62, size: [0.11, 0.36], brightEvery: 73 },
      { count: 900, min: 28, max: 44, size: [0.14, 0.4], brightEvery: 67 },
      { count: 280, min: 18, max: 26, size: [0.14, 0.43], brightEvery: 59 },
    ]
    const total = layers.reduce((sum, layer) => sum + layer.count, 0)
    const positions = new Float32Array(total * 3)
    const sizes = new Float32Array(total)
    const twinkles = new Float32Array(total)
    const bright = new Float32Array(total)
    const colors = new Float32Array(total * 3)
    const color = new THREE.Color()
    let cursor = 0
    for (const layer of layers) {
      for (let i = 0; i < layer.count; i += 1) {
        const radius = this.random.range(layer.min, layer.max)
        const theta = this.random.range(0, Math.PI * 2)
        const phi = Math.acos(this.random.range(-0.92, 0.92))
        positions[cursor * 3] = radius * Math.sin(phi) * Math.cos(theta)
        positions[cursor * 3 + 1] = radius * Math.cos(phi)
        positions[cursor * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta)
        const isBright = cursor % layer.brightEvery === 0
        sizes[cursor] = isBright ? this.random.range(0.62, 1.0) : this.random.range(layer.size[0], layer.size[1])
        twinkles[cursor] = this.random.next()
        bright[cursor] = isBright ? 1 : 0
        if (cursor % 13 === 0) color.setHSL(this.random.range(0.07, 0.12), 0.5, this.random.range(0.62, 0.82))
        else color.setHSL(this.random.range(0.53, 0.66), this.random.range(0.12, 0.42), this.random.range(0.58, 0.9))
        colors.set([color.r, color.g, color.b], cursor * 3)
        cursor += 1
      }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    geometry.setAttribute('aTwinkle', new THREE.BufferAttribute(twinkles, 1))
    geometry.setAttribute('aBright', new THREE.BufferAttribute(bright, 1))
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    this.starMaterial = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader: starVertex, fragmentShader: starFragment, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })
    const stars = new THREE.Points(geometry, this.starMaterial)
    stars.renderOrder = -7
    this.root.add(stars)
  }

  private buildGalaxy(): void {
    this.galaxyMaterial = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader: galaxyVertex, fragmentShader: galaxyFragment, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })
    const galaxy = new THREE.Mesh(new THREE.PlaneGeometry(12, 7.6), this.galaxyMaterial)
    galaxy.position.set(-6.2, 3.25, -29)
    galaxy.rotation.z = -0.22
    galaxy.scale.setScalar(1.32)
    galaxy.renderOrder = -8
    this.root.add(galaxy)
    this.galaxyMeshes.push(galaxy)
    const galaxyB = new THREE.Mesh(new THREE.PlaneGeometry(12, 7.6), this.galaxyMaterial)
    galaxyB.position.set(4.8, -3.8, -31)
    galaxyB.rotation.z = 0.95
    galaxyB.scale.setScalar(0.62)
    galaxyB.renderOrder = -8
    this.root.add(galaxyB)
    this.galaxyMeshes.push(galaxyB)
    const haze = makeGlow('#3c5f8c', 13.2, 0.13)
    haze.position.set(-6.2, 3.25, -29.4)
    haze.renderOrder = -9
    this.root.add(haze)
    const galaxyHit = new THREE.Mesh(new THREE.SphereGeometry(3.0, 12, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))
    galaxyHit.position.set(-6.2, 3.25, -28.8)
    galaxyHit.userData.interaction = { kind: 'inspect', id: 'galaxy', title: COSMOS_POIS[0].title, body: COSMOS_POIS[0].body }
    this.root.add(galaxyHit)
  }

  private buildPointsOfInterest(): void {
    const nursery = new THREE.Group()
    nursery.position.set(-8.6, 0.8, -22)
    const count = 190
    const positions = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const twinkles = new Float32Array(count)
    const bright = new Float32Array(count)
    const colors = new Float32Array(count * 3)
    const color = new THREE.Color()
    for (let i = 0; i < count; i += 1) {
      const radius = Math.pow(this.random.next(), 1.75) * 2.1
      const theta = this.random.range(0, Math.PI * 2)
      const phi = Math.acos(this.random.range(-1, 1))
      positions[i * 3] = Math.sin(phi) * Math.cos(theta) * radius
      positions[i * 3 + 1] = Math.cos(phi) * radius * 0.72
      positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius * 0.65
      const isBright = i % 29 === 0
      sizes[i] = isBright ? this.random.range(0.55, 0.9) : this.random.range(0.14, 0.42)
      twinkles[i] = this.random.next()
      bright[i] = isBright ? 1 : 0
      if (i % 7 === 0) color.setHSL(this.random.range(0.07, 0.12), 0.48, this.random.range(0.62, 0.8))
      else color.setHSL(this.random.range(0.52, 0.64), this.random.range(0.2, 0.5), this.random.range(0.6, 0.92))
      colors.set([color.r, color.g, color.b], i * 3)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    geometry.setAttribute('aTwinkle', new THREE.BufferAttribute(twinkles, 1))
    geometry.setAttribute('aBright', new THREE.BufferAttribute(bright, 1))
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    const cluster = new THREE.Points(geometry, this.starMaterial!)
    cluster.renderOrder = -6
    nursery.add(cluster)
    const nurseryGlow = makeGlow('#5f88c8', 5.6, 0.2)
    nurseryGlow.position.z = -0.4
    nursery.add(nurseryGlow)
    const nurseryWarm = makeGlow('#e8b477', 2.4, 0.2)
    nurseryWarm.position.set(0.2, 0.1, -0.2)
    nursery.add(nurseryWarm)
    const nurseryHit = new THREE.Mesh(new THREE.SphereGeometry(2.0, 12, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))
    nurseryHit.userData.interaction = { kind: 'inspect', id: 'nursery', title: COSMOS_POIS[1].title, body: COSMOS_POIS[1].body }
    nursery.add(nurseryHit)
    this.nurseryGroup = nursery
    this.root.add(nursery)

    const shardGroup = new THREE.Group()
    shardGroup.position.set(5.2, -2.6, -5.2)
    const envMap = this.envTexture
    const shardMaterials = [
      new THREE.MeshPhysicalMaterial({ color: '#3b8994', roughness: 0.22, metalness: 0.4, clearcoat: 0.85, clearcoatRoughness: 0.18, emissive: '#0b3440', emissiveIntensity: 0.4, flatShading: true, envMap, envMapIntensity: 1.05 }),
      new THREE.MeshPhysicalMaterial({ color: '#8ea4a8', roughness: 0.28, metalness: 0.5, clearcoat: 0.7, clearcoatRoughness: 0.22, emissive: '#17303c', emissiveIntensity: 0.25, flatShading: true, envMap, envMapIntensity: 0.95 }),
      new THREE.MeshPhysicalMaterial({ color: '#5c5a90', roughness: 0.25, metalness: 0.45, clearcoat: 0.8, clearcoatRoughness: 0.2, emissive: '#1d1b46', emissiveIntensity: 0.32, flatShading: true, envMap, envMapIntensity: 1 }),
    ]
    const shardGeometries = [
      createCrystalGeometry(0.22, 1.05, 5, 131),
      createCrystalGeometry(0.26, 1.2, 6, 151),
      createCrystalGeometry(0.2, 0.86, 5, 173),
    ]
    const fragmentSpecs: [number, [number, number, number], [number, number, number], number][] = [
      [0, [-0.75, 0.45, 0.2], [0.2, 0.4, -0.35], 0.85],
      [1, [0.35, -0.25, 0], [-0.15, 0.2, 0.5], 1.0],
      [2, [0.85, 0.55, -0.3], [0.1, -0.3, -0.6], 0.7],
      [1, [-0.3, -0.65, 0.1], [0.3, 0.1, 0.3], 0.62],
      [0, [0.1, 0.2, -0.55], [-0.2, 0.5, 0.15], 0.58],
    ]
    fragmentSpecs.forEach(([geoIndex, position, rotation, scale], index) => {
      const group = new THREE.Group()
      group.add(new THREE.Mesh(shardGeometries[geoIndex], shardMaterials[index % shardMaterials.length]))
      group.position.set(...position)
      group.rotation.set(...rotation)
      group.scale.setScalar(scale)
      shardGroup.add(group)
      this.shards.push({ group, base: new THREE.Vector3(...position), phase: index * 1.37, speed: 0.35 + index * 0.08 })
    })
    const amber = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), emissive('#ffb257', 2.2))
    amber.position.set(0.25, 0.25, 0.16)
    shardGroup.add(amber)
    const shardGlow = makeGlow('#4d9fa8', 3.2, 0.18)
    shardGlow.position.z = -0.45
    shardGroup.add(shardGlow)
    const shardHit = new THREE.Mesh(new THREE.SphereGeometry(1.75, 12, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))
    shardHit.userData.interaction = { kind: 'inspect', id: 'shards', title: COSMOS_POIS[2].title, body: COSMOS_POIS[2].body }
    shardGroup.add(shardHit)
    this.root.add(shardGroup)

    const ringGroup = new THREE.Group()
    ringGroup.position.set(-4.4, -2.4, -11.2)
    ringGroup.rotation.set(0.85, 0.35, 0.2)
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.026, 8, 96), new THREE.MeshBasicMaterial({ color: '#7bd3c9', transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false }))
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.015, 6, 80), new THREE.MeshBasicMaterial({ color: '#f0c27a', transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending, depthWrite: false }))
    ringB.rotation.set(1.1, 0.2, 0.4)
    const ringC = new THREE.Mesh(new THREE.TorusGeometry(1.34, 0.012, 6, 96, 2.5), new THREE.MeshBasicMaterial({ color: '#f0d5a3', transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false }))
    ringC.rotation.set(0.55, 0.4, 1.8)
    ringGroup.add(ringA, ringB, ringC)
    const lensDisc = new THREE.Mesh(new THREE.CircleGeometry(0.62, 48), new THREE.MeshBasicMaterial({ color: '#061222', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }))
    lensDisc.position.z = 0.01
    ringGroup.add(lensDisc)
    const ringGlow = makeGlow('#54bfc2', 4.2, 0.2)
    ringGlow.position.z = -0.3
    ringGroup.add(ringGlow)
    const ringHit = new THREE.Mesh(new THREE.SphereGeometry(1.55, 12, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))
    ringHit.userData.interaction = { kind: 'inspect', id: 'ring', title: COSMOS_POIS[3].title, body: COSMOS_POIS[3].body }
    ringGroup.add(ringHit)
    this.ringGroup = ringGroup
    this.root.add(ringGroup)
  }

  private buildArtifact(): void {
    this.artifact.position.set(2.15, 0.12, 0)
    this.artifact.rotation.set(0.08, -0.32, 0.06)
    const envMap = this.envTexture
    const materials = [
      new THREE.MeshPhysicalMaterial({ color: '#2f7f8b', roughness: 0.2, metalness: 0.38, clearcoat: 0.9, clearcoatRoughness: 0.16, emissive: '#0a3340', emissiveIntensity: 0.4, flatShading: true, envMap, envMapIntensity: 1.1 }),
      new THREE.MeshPhysicalMaterial({ color: '#8fa6a8', roughness: 0.27, metalness: 0.52, clearcoat: 0.72, clearcoatRoughness: 0.22, emissive: '#182f3d', emissiveIntensity: 0.25, flatShading: true, envMap, envMapIntensity: 1.0 }),
      new THREE.MeshPhysicalMaterial({ color: '#5d5b90', roughness: 0.24, metalness: 0.44, clearcoat: 0.82, clearcoatRoughness: 0.18, emissive: '#1e1b48', emissiveIntensity: 0.32, flatShading: true, envMap, envMapIntensity: 1.05 }),
      new THREE.MeshPhysicalMaterial({ color: '#213b4c', roughness: 0.3, metalness: 0.6, clearcoat: 0.5, clearcoatRoughness: 0.26, emissive: '#091b29', emissiveIntensity: 0.3, flatShading: true, envMap, envMapIntensity: 0.9 }),
    ]
    const geometries = [
      createCrystalGeometry(0.44, 2.58, 6, 11),
      createCrystalGeometry(0.42, 2.58, 5, 37),
      createCrystalGeometry(0.46, 2.58, 6, 73),
    ]
    const edgeMaterial = new THREE.LineBasicMaterial({ color: '#d9c08f', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending })
    for (const config of SHARDS) {
      const shard = new THREE.Group()
      const mesh = new THREE.Mesh(geometries[config.geometry], materials[config.material])
      shard.add(mesh)
      if (config.edges) {
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometries[config.geometry], 1), edgeMaterial)
        edges.scale.setScalar(1.006)
        shard.add(edges)
      }
      shard.position.set(...config.position)
      shard.rotation.set(...config.rotation)
      shard.scale.set(...config.scale)
      this.artifact.add(shard)
    }
    const nested = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), new THREE.MeshPhysicalMaterial({ color: '#69c2bd', transparent: true, opacity: 0.2, roughness: 0.12, metalness: 0.25, depthWrite: false, envMap, envMapIntensity: 1.2 }))
    nested.position.set(0, 0.04, -0.08)
    nested.scale.set(0.82, 1.25, 0.82)
    this.artifact.add(nested)
    const heart = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 0), new THREE.MeshStandardMaterial({ color: '#6b3c20', emissive: '#ff9f3f', emissiveIntensity: 1.55, roughness: 0.28, metalness: 0.5, flatShading: true }))
    heart.position.set(0, 0.05, 0.1)
    heart.scale.set(0.9, 1.3, 0.9)
    this.artifact.add(heart)
    const gridPoints: THREE.Vector3[] = []
    const steps = [-0.3, 0, 0.3]
    for (const a of steps) {
      for (const b of steps) {
        gridPoints.push(new THREE.Vector3(-0.3, a, b), new THREE.Vector3(0.3, a, b))
        gridPoints.push(new THREE.Vector3(a, -0.3, b), new THREE.Vector3(a, 0.3, b))
        gridPoints.push(new THREE.Vector3(a, b, -0.3), new THREE.Vector3(a, b, 0.3))
      }
    }
    const grid = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(gridPoints), new THREE.LineBasicMaterial({ color: '#f3b55b', transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending }))
    grid.position.set(0, 0.05, 0.14)
    this.artifact.add(grid)
    const amber = emissive('#ffb257', 2.8)
    const windowGeometry = new THREE.BoxGeometry(0.075, 0.075, 0.075)
    for (let i = 0; i < 20; i += 1) {
      const angle = this.random.range(0, Math.PI * 2)
      const y = this.random.range(-0.85, 0.9)
      const radius = this.random.range(0.38, 0.78) * (1 - Math.abs(y) * 0.2)
      const window = new THREE.Mesh(windowGeometry, amber)
      window.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius * 0.75 + 0.18)
      window.rotation.set(angle, y, angle * 0.5)
      window.scale.setScalar(this.random.range(0.7, 1.25))
      this.artifact.add(window)
    }
    this.halo = makeGlow('#d99655', 6.6, 0.2)
    this.halo.position.set(0, 0, -0.9)
    this.artifact.add(this.halo)
    this.heartGlow = makeGlow('#ffb15c', 2.7, 0.34)
    this.heartGlow.position.set(0, 0.05, 0.45)
    this.artifact.add(this.heartGlow)
    const hit = new THREE.Mesh(new THREE.SphereGeometry(2.05, 16, 10), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))
    this.artifact.add(hit)
    this.addPortal({ id: 'crystal', target: 'botopia', label: 'Enter the crystalline artifact', shortLabel: 'Crystalline relic', anchor: new THREE.Vector3(2.15, 0.12, 0.35), color: '#e7ad62', motif: 'crystal', object: this.artifact })
  }

  private buildCrystalClusters(): void {
    const geometry = createCrystalGeometry(0.11, 0.58, 5, 311)
    const material = new THREE.MeshPhysicalMaterial({ color: '#6fa3aa', roughness: 0.24, metalness: 0.46, clearcoat: 0.82, clearcoatRoughness: 0.18, emissive: '#12343f', emissiveIntensity: 0.36, flatShading: true, envMap: this.envTexture, envMapIntensity: 1.05 })
    const amber = emissive('#ffb257', 2.0)
    const configs: { center: [number, number, number]; count: number; scale: number }[] = [
      { center: [-5.4, 1.3, -4.2], count: 6, scale: 1.0 },
      { center: [5.8, 3.2, -10.5], count: 6, scale: 1.15 },
      { center: [-0.8, -3.0, -7.0], count: 5, scale: 0.9 },
    ]
    configs.forEach((config, clusterIndex) => {
      const group = new THREE.Group()
      group.position.set(...config.center)
      const mesh = new THREE.InstancedMesh(geometry, material, config.count)
      const dummy = new THREE.Object3D()
      for (let i = 0; i < config.count; i += 1) {
        const angle = this.random.range(0, Math.PI * 2)
        const radius = this.random.range(0.05, 0.5) * config.scale
        dummy.position.set(Math.cos(angle) * radius, this.random.range(-0.35, 0.35) * config.scale, Math.sin(angle) * radius * 0.65)
        dummy.rotation.set(this.random.range(-0.9, 0.9), this.random.range(0, Math.PI * 2), this.random.range(-0.9, 0.9))
        const scale = this.random.range(0.45, 1.05) * config.scale
        dummy.scale.set(scale, scale * this.random.range(0.8, 1.45), scale)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
      group.add(mesh)
      const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), amber)
      spark.position.set(0.05, 0.05, 0.12)
      group.add(spark)
      this.crystalClusters.push({ group, phase: clusterIndex * 1.8 })
      this.root.add(group)
    })
  }

  private buildComet(): void {
    const comet = new THREE.Group()
    const segments = 28
    const positions: number[] = []
    const uvs: number[] = []
    const indices: number[] = []
    for (let i = 0; i <= segments; i += 1) {
      const u = i / segments
      const width = 0.12 * Math.pow(1 - u, 1.4) + 0.004
      const curve = Math.sin(u * Math.PI) * 0.16
      positions.push(0, curve - width, 0, 0, curve + width, 0)
      uvs.push(u, 0, u, 1)
    }
    for (let i = 0; i < segments; i += 1) {
      const a = i * 2
      indices.push(a, a + 2, a + 1, a + 2, a + 3, a + 1)
    }
    const tailGeometry = new THREE.BufferGeometry()
    tailGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    tailGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    tailGeometry.setIndex(indices)
    this.cometMaterial = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader: cometTailVertex, fragmentShader: cometTailFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
    const tail = new THREE.Mesh(tailGeometry, this.cometMaterial)
    tail.scale.x = 4.8
    tail.frustumCulled = false
    comet.add(tail)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), emissive('#fff1d2', 2.4))
    comet.add(head)
    const glowA = makeGlow('#c8eee4', 0.95, 0.55)
    const glowB = makeGlow('#ffd49b', 0.55, 0.55)
    comet.add(glowA, glowB)
    const dustCount = 24
    const dustPositions = new Float32Array(dustCount * 3)
    for (let i = 0; i < dustCount; i += 1) {
      const u = this.random.range(0.05, 0.95)
      dustPositions[i * 3] = u * 4.6
      dustPositions[i * 3 + 1] = this.random.range(-0.16, 0.16) * (1 - u * 0.5)
      dustPositions[i * 3 + 2] = this.random.range(-0.15, 0.15)
    }
    const dustGeometry = new THREE.BufferGeometry()
    dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3))
    this.cometDust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({ color: '#d4ebe5', size: 0.024, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending }))
    comet.add(this.cometDust)
    comet.position.set(-3.5, 3.9 + Math.sin(1) * 1.2, -20)
    comet.rotation.z = Math.atan2(-Math.cos(1) * 1.2 * 0.06, -5.2 * 0.035)
    this.comet = comet
    this.root.add(comet)
  }

  private buildAurora(): void {
    const layers: { size: [number, number]; position: [number, number, number]; rotation: [number, number, number]; layer: number; opacity: number; order: number; seed: number; heightScale: number; curve: number; colorShift: number; pink: number }[] = [
      { size: [42, 17], position: [-2.5, 5.4, -24.5], rotation: [0.02, 0.03, 0.035], layer: 0, opacity: 0.9, order: -6, seed: 0, heightScale: 1, curve: 1, colorShift: 0, pink: 0.52 },
      { size: [36, 14.5], position: [-3.2, 4.5, -17.5], rotation: [-0.015, -0.04, -0.055], layer: 1, opacity: 0.64, order: -5, seed: 0, heightScale: 1, curve: 1, colorShift: 0, pink: 0.52 },
      { size: [32, 14.8], position: [-22.5, 5.0, 2.0], rotation: [0.015, 1.659, -0.045], layer: 0, opacity: 0.8, order: -6, seed: 1.7, heightScale: 0.88, curve: 0.8, colorShift: -0.02, pink: 0.2 },
      { size: [36, 16.2], position: [2.0, 5.6, 22.5], rotation: [-0.02, -3.053, 0.04], layer: 0, opacity: 0.84, order: -6, seed: 3.9, heightScale: 1.12, curve: 1.15, colorShift: 0.09, pink: 0.65 },
      { size: [30, 13.8], position: [22.5, 4.8, 2.0], rotation: [0.018, -1.659, 0.055], layer: 0, opacity: 0.78, order: -6, seed: 5.6, heightScale: 0.95, curve: 0.9, colorShift: 0.03, pink: 0.32 },
    ]
    for (const config of layers) {
      const material = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uLayer: { value: config.layer }, uOpacity: { value: config.opacity }, uSeed: { value: config.seed }, uHeightScale: { value: config.heightScale }, uCurve: { value: config.curve }, uColorShift: { value: config.colorShift }, uPink: { value: config.pink } }, vertexShader: auroraVertex, fragmentShader: auroraFragment, transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide, blending: THREE.NormalBlending })
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(config.size[0], config.size[1], 28, 12), material)
      mesh.position.set(...config.position)
      mesh.rotation.set(...config.rotation)
      mesh.renderOrder = config.order
      mesh.frustumCulled = true
      this.auroraMaterials.push(material)
      this.auroraGroup.add(mesh)
    }
    const auroraPoi = COSMOS_POIS.find((poi) => poi.id === 'aurora')
    const hitPositions: [number, number, number, number][] = [[-2.6, 5.4, -20.5, 5.2], [-22.5, 5.0, 2.0, 4.4], [2.0, 5.6, 22.5, 4.6], [22.5, 4.8, 2.0, 4.2]]
    for (const [x, y, z, radius] of hitPositions) {
      const auroraHit = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 10), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))
      auroraHit.position.set(x, y, z)
      if (auroraPoi) auroraHit.userData.interaction = { kind: 'inspect', id: auroraPoi.id, title: auroraPoi.title, body: auroraPoi.body }
      this.auroraGroup.add(auroraHit)
    }
    this.root.add(this.auroraGroup)
  }

  drag(dx: number, dy: number, camera: THREE.PerspectiveCamera): void {
    this.poiTween = null
    super.drag(dx, dy, camera)
  }

  pan(dx: number, dy: number, camera: THREE.PerspectiveCamera): void {
    this.poiTween = null
    super.pan(dx, dy, camera)
  }

  move(amount: number, camera: THREE.PerspectiveCamera): void {
    this.poiTween = null
    super.move(amount, camera)
  }

  zoom(delta: number, x: number, y: number, camera: THREE.PerspectiveCamera): void {
    this.poiTween = null
    super.zoom(delta, x, y, camera)
  }

  lookTowardPoi(index: number): void {
    const poi = COSMOS_POIS[index]
    if (!poi || !this.camera) return
    if (poi.focus) {
      const target = new THREE.Vector3(...poi.focus.target)
      const offset = new THREE.Vector3(...poi.focus.position).sub(target)
      const length = Math.max(0.001, offset.length())
      this.poiTween = {
        fromTarget: this.target.clone(),
        toTarget: target,
        fromYaw: this.yaw,
        toYaw: Math.atan2(offset.x, offset.z),
        fromPitch: this.pitch,
        toPitch: clamp(Math.asin(clamp(offset.y / length, -1, 1)), this.minPitch, this.maxPitch),
        fromDistance: this.distance,
        toDistance: clamp(length, this.minDistance, this.maxDistance),
        elapsed: 0,
        duration: 1.35,
      }
      return
    }
    const point = new THREE.Vector3(...poi.position)
    const direction = point.clone().sub(this.camera.position).normalize()
    const desired = this.camera.position.clone().addScaledVector(direction, Math.min(8, this.camera.position.distanceTo(point)))
    const offset = desired.clone().sub(this.panCenter)
    if (offset.length() > this.panRadius) desired.copy(this.panCenter).add(offset.setLength(this.panRadius))
    this.poiTween = { fromTarget: this.target.clone(), toTarget: desired, elapsed: 0, duration: 1.25 }
  }

  getProximityHint(camera: THREE.PerspectiveCamera): string {
    const portal = this.portals[0]
    if (portal && camera.position.distanceTo(portal.anchor) < 4.2 && isOnScreen(portal.anchor, camera)) return 'Enter the crystalline relic'
    for (const poi of COSMOS_POIS) {
      const point = new THREE.Vector3(...poi.position)
      if (camera.position.distanceTo(point) < poi.hintRadius && isOnScreen(point, camera)) return poi.prompt
    }
    return ''
  }

  private advancePoiTween(dt: number): void {
    if (!this.poiTween) return
    this.poiTween.elapsed += dt
    const t = easeInOut(clamp(this.poiTween.elapsed / this.poiTween.duration, 0, 1))
    this.target.lerpVectors(this.poiTween.fromTarget, this.poiTween.toTarget, t)
    if (this.poiTween.fromYaw !== undefined && this.poiTween.toYaw !== undefined) this.yaw = this.poiTween.fromYaw + (this.poiTween.toYaw - this.poiTween.fromYaw) * t
    if (this.poiTween.fromPitch !== undefined && this.poiTween.toPitch !== undefined) this.pitch = clamp(this.poiTween.fromPitch + (this.poiTween.toPitch - this.poiTween.fromPitch) * t, this.minPitch, this.maxPitch)
    if (this.poiTween.fromDistance !== undefined && this.poiTween.toDistance !== undefined) this.distance = clamp(this.poiTween.fromDistance + (this.poiTween.toDistance - this.poiTween.fromDistance) * t, this.minDistance, this.maxDistance)
    this.applyCamera()
    if (t >= 1) this.poiTween = null
  }

  updateWhilePaused(dt: number, _camera: THREE.PerspectiveCamera): void {
    this.advancePoiTween(dt)
  }

  resize(width: number, height: number): void {
    const narrow = width / Math.max(1, height) < 0.8
    const x = narrow ? 0.35 : 2.15
    this.artifact.position.x = x
    this.artifact.scale.setScalar(narrow ? 0.72 : 1)
    const portal = this.portals[0]
    if (portal) portal.anchor.set(x, 0.12, 0.35)
  }

  dispose(): void {
    this.envTexture?.dispose()
    super.dispose()
  }

  update(dt: number, elapsed: number, camera: THREE.PerspectiveCamera): void {
    super.update(dt, elapsed, camera)
    if (!this.reducedMotion) {
      this.artifact.rotation.y += dt * 0.055
      this.artifact.rotation.x = 0.08 + Math.sin(elapsed * 0.2) * 0.025
      if (this.galaxyMeshes[0]) this.galaxyMeshes[0].rotation.z = -0.22 + elapsed * 0.006
      if (this.galaxyMeshes[1]) this.galaxyMeshes[1].rotation.z = 0.95 - elapsed * 0.004
      if (this.nurseryGroup) {
        this.nurseryGroup.rotation.y = elapsed * 0.018
        this.nurseryGroup.position.y = 0.8 + Math.sin(elapsed * 0.25) * 0.12
      }
      for (const shard of this.shards) {
        shard.group.position.set(shard.base.x + Math.sin(elapsed * shard.speed + shard.phase) * 0.12, shard.base.y + Math.cos(elapsed * shard.speed * 0.8 + shard.phase) * 0.16, shard.base.z + Math.sin(elapsed * shard.speed * 0.6 + shard.phase * 1.7) * 0.1)
        shard.group.rotation.y += dt * shard.speed * 0.35
        shard.group.rotation.z += dt * shard.speed * 0.12
      }
      if (this.ringGroup) {
        this.ringGroup.rotation.z += dt * 0.08
        this.ringGroup.rotation.y = 0.35 + Math.sin(elapsed * 0.18) * 0.14
        this.ringGroup.scale.setScalar(1 + Math.sin(elapsed * 0.9) * 0.035)
      }
      if (this.comet) {
        const x = -3.5 + Math.sin(elapsed * 0.035) * 5.2
        const y = 3.9 + Math.sin(elapsed * 0.06 + 1) * 1.2
        const z = -18 - Math.cos(elapsed * 0.035) * 2
        this.comet.position.set(x, y, z)
        const vx = Math.cos(elapsed * 0.035) * 5.2 * 0.035
        const vy = Math.cos(elapsed * 0.06 + 1) * 1.2 * 0.06
        this.comet.rotation.z = Math.atan2(-vy, -vx)
        if (this.cometDust) this.cometDust.rotation.x = Math.sin(elapsed * 0.25) * 0.25
      }
      for (const cluster of this.crystalClusters) {
        cluster.group.rotation.y = elapsed * 0.06 + cluster.phase
        cluster.group.scale.setScalar(1 + Math.sin(elapsed * 0.5 + cluster.phase) * 0.04)
      }
    }
    if (this.cometMaterial) this.cometMaterial.uniforms.uTime.value = this.reducedMotion ? 0 : elapsed
    for (const material of this.auroraMaterials) material.uniforms.uTime.value = this.reducedMotion ? 0 : elapsed
    this.auroraGroup.position.x = this.reducedMotion ? 0 : Math.sin(elapsed * 0.012) * 0.4
    this.advancePoiTween(dt)
    if (this.sky) this.sky.position.copy(camera.position)
    if (this.starMaterial) this.starMaterial.uniforms.uTime.value = this.reducedMotion ? 0 : elapsed
    if (this.skyMaterial) this.skyMaterial.uniforms.uTime.value = this.reducedMotion ? 0 : elapsed
    if (this.galaxyMaterial) this.galaxyMaterial.uniforms.uTime.value = this.reducedMotion ? 0 : elapsed
    if (this.halo) {
      const distance = camera.position.distanceTo(this.artifact.position)
      this.halo.scale.setScalar(1 + Math.max(0, 8 - distance) * 0.03)
      ;(this.halo.material as THREE.ShaderMaterial).uniforms.uIntensity.value = 0.18 + Math.max(0, 8 - distance) * 0.02
    }
    if (this.heartGlow && !this.reducedMotion) (this.heartGlow.material as THREE.ShaderMaterial).uniforms.uIntensity.value = 0.3 + Math.sin(elapsed * 1.3) * 0.05
  }
}
