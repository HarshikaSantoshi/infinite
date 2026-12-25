export interface InputCallbacks {
  onTap: (x: number, y: number) => void
  onDrag: (dx: number, dy: number, x: number, y: number, pan: boolean) => void
  onPan: (dx: number, dy: number) => void
  onWheel: (delta: number, x: number, y: number) => void
  onPinch: (scale: number, x: number, y: number) => void
  onHover: (x: number, y: number) => void
}

interface Pointer { x: number; y: number; startX: number; startY: number; button: number; shift: boolean }

export class InputManager {
  private pointers = new Map<number, Pointer>()
  private moved = false
  private pinchDistance = 0
  private pinchMid = { x: 0, y: 0 }
  private canvas: HTMLCanvasElement
  private callbacks: InputCallbacks

  constructor(canvas: HTMLCanvasElement, callbacks: InputCallbacks) {
    this.canvas = canvas
    this.callbacks = callbacks
    canvas.style.touchAction = 'none'
    canvas.addEventListener('pointerdown', this.down)
    canvas.addEventListener('pointermove', this.move)
    canvas.addEventListener('pointerup', this.up)
    canvas.addEventListener('pointercancel', this.up)
    canvas.addEventListener('pointerleave', this.leave)
    canvas.addEventListener('wheel', this.wheel, { passive: false })
    canvas.addEventListener('contextmenu', this.contextmenu)
  }

  dispose(): void {
    this.canvas.removeEventListener('pointerdown', this.down)
    this.canvas.removeEventListener('pointermove', this.move)
    this.canvas.removeEventListener('pointerup', this.up)
    this.canvas.removeEventListener('pointercancel', this.up)
    this.canvas.removeEventListener('pointerleave', this.leave)
    this.canvas.removeEventListener('wheel', this.wheel)
    this.canvas.removeEventListener('contextmenu', this.contextmenu)
    this.pointers.clear()
  }

  private down = (event: PointerEvent): void => {
    try { this.canvas.setPointerCapture(event.pointerId) } catch { /* synthetic or inactive pointer */ }
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, button: event.button, shift: event.shiftKey })
    if (this.pointers.size === 2) {
      const points = [...this.pointers.values()]
      this.pinchDistance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y)
      this.pinchMid = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 }
      this.moved = true
    } else {
      this.moved = false
    }
  }

  private move = (event: PointerEvent): void => {
    const pointer = this.pointers.get(event.pointerId)
    if (!pointer) {
      this.callbacks.onHover(event.clientX, event.clientY)
      return
    }
    const dx = event.clientX - pointer.x
    const dy = event.clientY - pointer.y
    pointer.x = event.clientX
    pointer.y = event.clientY
    if (Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > 5) this.moved = true
    if (this.pointers.size === 2) {
      const points = [...this.pointers.values()]
      const nextDistance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y)
      const nextMid = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 }
      if (this.pinchDistance > 0 && nextDistance > 0) this.callbacks.onPinch(nextDistance / this.pinchDistance, nextMid.x, nextMid.y)
      const panX = nextMid.x - this.pinchMid.x
      const panY = nextMid.y - this.pinchMid.y
      if (Math.abs(panX) + Math.abs(panY) > 0.01) this.callbacks.onPan(panX, panY)
      this.pinchDistance = nextDistance
      this.pinchMid = nextMid
    } else if (this.moved) {
      this.callbacks.onDrag(dx, dy, event.clientX, event.clientY, pointer.shift || pointer.button === 2)
    }
  }

  private up = (event: PointerEvent): void => {
    const pointer = this.pointers.get(event.pointerId)
    if (pointer && !this.moved && this.pointers.size === 1) this.callbacks.onTap(event.clientX, event.clientY)
    this.pointers.delete(event.pointerId)
    if (this.pointers.size < 2) this.pinchDistance = 0
    try {
      if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId)
    } catch { /* synthetic or inactive pointer */ }
  }

  private leave = (event: PointerEvent): void => {
    if (!this.pointers.has(event.pointerId)) this.callbacks.onHover(-1, -1)
  }

  private wheel = (event: WheelEvent): void => {
    event.preventDefault()
    this.callbacks.onWheel(event.deltaY, event.clientX, event.clientY)
  }

  private contextmenu = (event: MouseEvent): void => {
    event.preventDefault()
  }
}
