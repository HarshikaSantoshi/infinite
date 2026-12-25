export class AmbientAudio {
  private context?: AudioContext
  private gain?: GainNode
  private oscillators: OscillatorNode[] = []
  enabled = false

  async toggle(): Promise<boolean> {
    if (this.enabled) {
      this.stop()
      return false
    }
    const AudioContextClass = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioContextClass) return false
    this.context = new AudioContextClass()
    await this.context.resume()
    this.gain = this.context.createGain()
    this.gain.gain.value = 0.025
    this.gain.connect(this.context.destination)
    for (const [frequency, type] of [[55, 'sine'], [82.4, 'sine'], [110, 'triangle']] as [number, OscillatorType][]) {
      const oscillator = this.context.createOscillator()
      oscillator.type = type
      oscillator.frequency.value = frequency
      oscillator.connect(this.gain)
      oscillator.start()
      this.oscillators.push(oscillator)
    }
    this.enabled = true
    return true
  }

  setPaused(paused: boolean): void {
    if (this.gain && this.context) this.gain.gain.setTargetAtTime(paused ? 0 : this.enabled ? 0.025 : 0, this.context.currentTime, 0.15)
  }

  stop(): void {
    this.oscillators.forEach((oscillator) => { oscillator.stop(); oscillator.disconnect() })
    this.oscillators = []
    this.gain?.disconnect()
    void this.context?.close()
    this.context = undefined
    this.enabled = false
  }
}
