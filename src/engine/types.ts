import * as THREE from 'three'

export type WorldId = 'cosmos' | 'botopia' | 'morph' | 'abyss'
export type PortalId = 'crystal' | 'workshop' | 'observatory' | 'aperture' | 'core'

export interface PortalDescriptor {
  id: PortalId
  target: WorldId
  label: string
  shortLabel: string
  anchor: THREE.Vector3
  color: string
  motif: 'crystal' | 'sculpture' | 'lens' | 'aperture' | 'core'
  object: THREE.Object3D
}

export interface WorldPose {
  position: [number, number, number]
  target: [number, number, number]
  zoom?: number
  center?: [number, number]
}

export type Interaction =
  | { kind: 'portal'; portal: PortalDescriptor }
  | { kind: 'bot'; id: number }
  | { kind: 'resource'; id: number }
  | { kind: 'charger' }
  | { kind: 'freeze' }
  | { kind: 'focus'; id: string }
  | { kind: 'inspect'; id: string; title: string; body: string }

export interface World {
  id: WorldId
  root: THREE.Group
  portals: PortalDescriptor[]
  enter(camera: THREE.PerspectiveCamera, pose?: WorldPose): void
  exit(): void
  update(dt: number, elapsed: number, camera: THREE.PerspectiveCamera): void
  resize(width: number, height: number): void
  hitTest(raycaster: THREE.Raycaster): Interaction | null
  drag(dx: number, dy: number, camera: THREE.PerspectiveCamera): void
  pan(dx: number, dy: number, camera: THREE.PerspectiveCamera): void
  move(amount: number, camera: THREE.PerspectiveCamera): void
  zoom(delta: number, x: number, y: number, camera: THREE.PerspectiveCamera): void
  pinch(scale: number, camera: THREE.PerspectiveCamera, x?: number, y?: number): void
  getPose(): WorldPose
  setPose(pose: WorldPose, camera: THREE.PerspectiveCamera): void
  setReducedMotion(value: boolean): void
  getProximityHint(camera: THREE.PerspectiveCamera): string
  updateWhilePaused?(dt: number, camera: THREE.PerspectiveCamera): void
  dispose(): void
}

export interface WorldSnapshot {
  world: WorldId
  pose: WorldPose
}

export interface ExperienceState {
  world: WorldId
  transitioning: boolean
  paused: boolean
  reducedMotion: boolean
  sound: boolean
  hint: string
  selectedBot: number | null
  followingBot: number | null
  discovery: { id: string; title: string; body: string } | null
  proximityHint: string
  arrivalId: number
  daylight: number
  interactables: { id: string; label: string; kind: 'portal' | 'bot' | 'resource' | 'charger' | 'focus' | 'region' | 'poi' }[]
  construction: number
  botCount: number
}

export interface ExperienceCallbacks {
  onState: (state: ExperienceState) => void
  onBot: (id: number | null) => void
  onAnnouncement: (message: string) => void
  onError: (message: string) => void
}
