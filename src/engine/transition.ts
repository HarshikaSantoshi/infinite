export type TransitionPhase = 'idle' | 'approach' | 'crossing' | 'arrival'

export interface TransitionStep {
  active: boolean
  progress: number
  phase: TransitionPhase
  switchedNow: boolean
  complete: boolean
}

export class TransitionMachine {
  active = false
  elapsed = 0
  duration = 2.05
  switched = false
  portalId = ''

  begin(portalId: string, duration: number): boolean {
    if (this.active) return false
    this.active = true
    this.elapsed = 0
    this.duration = Math.max(0.01, duration)
    this.switched = false
    this.portalId = portalId
    return true
  }

  advance(dt: number): TransitionStep {
    if (!this.active) return { active: false, progress: 0, phase: 'idle', switchedNow: false, complete: false }
    this.elapsed = Math.min(this.duration, this.elapsed + Math.max(0, dt))
    const progress = this.elapsed / this.duration
    let switchedNow = false
    if (progress >= 0.55 && !this.switched) {
      this.switched = true
      switchedNow = true
    }
    const phase: TransitionPhase = progress < 0.55 ? 'approach' : progress < 0.72 ? 'crossing' : progress < 1 ? 'arrival' : 'idle'
    const complete = progress >= 1
    if (complete) this.active = false
    return { active: this.active, progress, phase, switchedNow, complete }
  }

  reset(): void {
    this.active = false
    this.elapsed = 0
    this.switched = false
    this.portalId = ''
  }
}
