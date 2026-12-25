import * as THREE from 'three'
import { clamp } from './random'

export function cursorZoom(center: [number, number], zoom: number, delta: number, cursor: [number, number]): { center: [number, number]; zoom: number } {
  const nextZoom = clamp(zoom * Math.exp(-delta * 0.001), 0.7, 96)
  const scale = 1 / zoom - 1 / nextZoom
  return {
    zoom: nextZoom,
    center: [center[0] + cursor[0] * scale, center[1] + cursor[1] * scale],
  }
}

export function isOnScreen(point: THREE.Vector3, camera: THREE.Camera, margin = 0.06): boolean {
  const projected = point.clone().project(camera)
  return projected.z > -1 && projected.z < 1 && Math.abs(projected.x) <= 1 - margin && Math.abs(projected.y) <= 1 - margin
}

export function screenRay(clientX: number, clientY: number, rect: DOMRect, camera: THREE.Camera): THREE.Raycaster {
  const pointer = new THREE.Vector2(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    -((clientY - rect.top) / rect.height) * 2 + 1,
  )
  const raycaster = new THREE.Raycaster()
  raycaster.setFromCamera(pointer, camera)
  return raycaster
}
