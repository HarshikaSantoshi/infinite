import * as THREE from 'three'
import type { Interaction, PortalDescriptor, World, WorldId, WorldPose } from './types'
import { clamp } from './random'

export abstract class BaseWorld implements World {
  abstract id: WorldId
  root = new THREE.Group()
  portals: PortalDescriptor[] = []
  reducedMotion = false
  protected yaw = 0
  protected pitch = 0.35
  protected distance = 10
  protected target = new THREE.Vector3()
  protected camera?: THREE.PerspectiveCamera
  protected minDistance = 5
  protected maxDistance = 18
  protected minPitch = -0.15
  protected maxPitch = 1.15
  protected panRadius = 3.2
  protected panCenter = new THREE.Vector3()
  private defaultPose: WorldPose = { position: [0, 2, 10], target: [0, 0, 0] }

  protected setDefaultPose(pose: WorldPose): void {
    this.defaultPose = pose
  }

  enter(camera: THREE.PerspectiveCamera, pose?: WorldPose): void {
    this.root.visible = true
    this.camera = camera
    this.setPose(pose ?? this.defaultPose, camera)
  }

  exit(): void {
    this.root.visible = false
  }

  update(_dt: number, _elapsed: number, camera: THREE.PerspectiveCamera): void {
    this.camera = camera
  }

  resize(_width: number, _height: number): void {}

  hitTest(raycaster: THREE.Raycaster): Interaction | null {
    const hits = raycaster.intersectObjects(this.root.children, true)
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

  drag(dx: number, dy: number, camera: THREE.PerspectiveCamera): void {
    this.camera = camera
    this.yaw -= dx * 0.005
    this.pitch = clamp(this.pitch + dy * 0.004, this.minPitch, this.maxPitch)
    this.applyCamera()
  }

  pan(dx: number, dy: number, camera: THREE.PerspectiveCamera): void {
    this.camera = camera
    const forward = new THREE.Vector3()
    camera.getWorldDirection(forward)
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize()
    const up = new THREE.Vector3(0, 1, 0)
    const scale = Math.max(0.002, this.distance * 0.0014)
    this.target.addScaledVector(right, -dx * scale).addScaledVector(up, dy * scale)
    const offset = this.target.clone().sub(this.panCenter)
    if (offset.length() > this.panRadius) this.target.copy(this.panCenter).add(offset.setLength(this.panRadius))
    this.applyCamera()
  }

  move(amount: number, camera: THREE.PerspectiveCamera): void {
    this.camera = camera
    const forward = this.target.clone().sub(camera.position)
    if (forward.lengthSq() < 0.0001) return
    this.target.addScaledVector(forward.normalize(), amount)
    const offset = this.target.clone().sub(this.panCenter)
    if (offset.length() > this.panRadius) this.target.copy(this.panCenter).add(offset.setLength(this.panRadius))
    this.applyCamera()
  }

  zoom(delta: number, _x: number, _y: number, camera: THREE.PerspectiveCamera): void {
    this.camera = camera
    this.distance = clamp(this.distance * Math.exp(delta * 0.001), this.minDistance, this.maxDistance)
    this.applyCamera()
  }

  pinch(scale: number, camera: THREE.PerspectiveCamera, _x?: number, _y?: number): void {
    this.camera = camera
    this.distance = clamp(this.distance / scale, this.minDistance, this.maxDistance)
    this.applyCamera()
  }

  getProximityHint(_camera: THREE.PerspectiveCamera): string {
    return ''
  }

  getPose(): WorldPose {
    const position = this.camera?.position ?? new THREE.Vector3(...this.defaultPose.position)
    return { position: [position.x, position.y, position.z], target: [this.target.x, this.target.y, this.target.z] }
  }

  setPose(pose: WorldPose, camera: THREE.PerspectiveCamera): void {
    this.camera = camera
    const position = new THREE.Vector3(...pose.position)
    this.target.set(...pose.target)
    const offset = position.clone().sub(this.target)
    this.distance = Math.max(0.01, offset.length())
    this.yaw = Math.atan2(offset.x, offset.z)
    this.pitch = Math.asin(clamp(offset.y / Math.max(offset.length(), 0.001), -1, 1))
    this.applyCamera()
  }

  setReducedMotion(value: boolean): void {
    this.reducedMotion = value
  }

  dispose(): void {
    const geometries = new Set<THREE.BufferGeometry>()
    const materials = new Set<THREE.Material>()
    this.root.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (mesh.geometry) geometries.add(mesh.geometry)
      if (Array.isArray(mesh.material)) mesh.material.forEach((material) => materials.add(material))
      else if (mesh.material) materials.add(mesh.material)
    })
    geometries.forEach((geometry) => geometry.dispose())
    materials.forEach((material) => material.dispose())
    this.root.clear()
  }

  protected applyCamera(): void {
    if (!this.camera) return
    const horizontal = Math.cos(this.pitch) * this.distance
    this.camera.position.set(
      this.target.x + Math.sin(this.yaw) * horizontal,
      this.target.y + Math.sin(this.pitch) * this.distance,
      this.target.z + Math.cos(this.yaw) * horizontal,
    )
    this.camera.lookAt(this.target)
    this.camera.updateMatrixWorld()
  }

  protected addPortal(portal: PortalDescriptor): void {
    portal.object.userData.portalId = portal.id
    this.portals.push(portal)
    this.root.add(portal.object)
  }
}
