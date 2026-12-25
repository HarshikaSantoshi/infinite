export type SoundWorld = 'cosmos' | 'botopia' | 'morph' | 'abyss'

interface WorldGraph {
  world: SoundWorld
  context: AudioContext
  bus: GainNode
  send: GainNode
  sources: AudioScheduledSourceNode[]
  nodes: AudioNode[]
  timers: number[]
  alive: boolean
  cleanupTimer?: number
}

const MASTER_LEVEL = 1
const CROSSFADE_SECONDS = 1.8
const WORLD_LEVEL: Record<SoundWorld, number> = {
  cosmos: 2.4,
  botopia: 2.9,
  morph: 2.6,
  abyss: 2.2,
}
const REVERB_SEND: Record<SoundWorld, number> = {
  cosmos: 0.6,
  botopia: 0.4,
  morph: 0.64,
  abyss: 0.62,
}

const D_MAJOR_9 = [146.83, 220, 277.18, 329.63, 369.99]
const B_MINOR_9 = [123.47, 185, 220, 293.66, 329.63]
const G_MAJOR_9 = [98, 146.83, 185, 246.94, 293.66]
const A_ADD_9 = [110, 164.81, 246.94, 277.18, 329.63]
const COSMOS_CHORDS = [D_MAJOR_9, B_MINOR_9, G_MAJOR_9, A_ADD_9]
const BOTOPIA_CHORDS = [
  [146.83, 220, 277.18, 369.99],
  [123.47, 185, 220, 293.66],
  [98, 146.83, 185, 246.94],
  [110, 164.81, 246.94, 277.18],
]
const MORPH_CHORDS = [
  [146.83, 185, 220, 293.66, 369.99],
  [123.47, 146.83, 185, 220, 293.66],
  [98, 146.83, 185, 246.94, 293.66],
  [110, 164.81, 246.94, 277.18, 329.63],
]
const ABYSS_CHORDS = [B_MINOR_9, G_MAJOR_9, D_MAJOR_9, A_ADD_9]

function seededRandom(seed: number): () => number {
  let value = seed >>> 0
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0
    return value / 4294967296
  }
}

function holdParam(param: AudioParam, time: number): void {
  const holdable = param as AudioParam & { cancelAndHoldAtTime?: (when: number) => void }
  if (holdable.cancelAndHoldAtTime) holdable.cancelAndHoldAtTime(time)
  else {
    param.cancelScheduledValues(time)
    param.setValueAtTime(param.value, time)
  }
}

interface PadOptions {
  freq: number
  gain: number
  type?: OscillatorType
  pan?: number
  detune?: number
  lowpass?: number
  q?: number
  lfoRate?: number
  lfoDepth?: number
  filterSweep?: number
  vibrato?: number
  vibratoRate?: number
  panRate?: number
  panDepth?: number
}

interface PadNoteOptions {
  freq: number
  gain: number
  duration: number
  attack?: number
  release?: number
  pan?: number
  detune?: number
  lowpass?: number
  vibratoCents?: number
  vibratoRate?: number
}

interface Partial {
  ratio: number
  level: number
  length: number
}

interface AdditiveOptions {
  freq: number
  gain: number
  attack?: number
  pan?: number
  lowpass?: number
  partials: Partial[]
}

export class AmbientAudio {
  enabled = false
  private context?: AudioContext
  private master?: GainNode
  private limiter?: DynamicsCompressorNode
  private reverb?: ConvolverNode
  private reverbGain?: GainNode
  private world: SoundWorld = 'cosmos'
  private current?: WorldGraph
  private retiring: WorldGraph[] = []
  private paused = false
  private starting = false
  private generation = 0

  async toggle(): Promise<boolean> {
    if (this.enabled || this.starting) {
      this.stop()
      return false
    }
    return this.start()
  }

  setWorld(world: SoundWorld): void {
    this.world = world
    if (!this.enabled || !this.context || !this.master || !this.reverb) return
    if (this.current?.world === world) return
    this.crossfadeTo(world)
  }

  setPaused(paused: boolean): void {
    this.paused = paused
    const context = this.context
    const master = this.master
    if (!context || !master) return
    const now = context.currentTime
    holdParam(master.gain, now)
    master.gain.linearRampToValueAtTime(paused ? 0 : MASTER_LEVEL, now + (paused ? 0.22 : 0.45))
  }

  stop(): void {
    this.generation += 1
    this.starting = false
    this.enabled = false
    const context = this.context
    const master = this.master
    const limiter = this.limiter
    const reverb = this.reverb
    const reverbGain = this.reverbGain
    const graphs = [...this.retiring]
    if (this.current) graphs.push(this.current)
    this.context = undefined
    this.master = undefined
    this.limiter = undefined
    this.reverb = undefined
    this.reverbGain = undefined
    this.current = undefined
    this.retiring = []
    graphs.forEach((graph) => {
      graph.alive = false
      graph.timers.forEach((timer) => window.clearInterval(timer))
      graph.timers = []
      if (graph.cleanupTimer !== undefined) window.clearTimeout(graph.cleanupTimer)
    })
    if (!context) return
    if (master) {
      const now = context.currentTime
      holdParam(master.gain, now)
      master.gain.linearRampToValueAtTime(0, now + 0.18)
    }
    window.setTimeout(() => {
      graphs.forEach((graph) => this.cleanupGraph(graph))
      try { reverbGain?.disconnect() } catch { /* already disconnected */ }
      try { reverb?.disconnect() } catch { /* already disconnected */ }
      try { limiter?.disconnect() } catch { /* already disconnected */ }
      try { master?.disconnect() } catch { /* already disconnected */ }
      if (context.state !== 'closed') void context.close().catch(() => undefined)
    }, 260)
  }

  private async start(): Promise<boolean> {
    const AudioContextClass = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioContextClass) return false
    const generation = ++this.generation
    this.starting = true
    let context: AudioContext
    try {
      context = new AudioContextClass({ latencyHint: 'playback' })
    } catch {
      try {
        context = new AudioContextClass()
      } catch {
        this.starting = false
        return false
      }
    }
    try {
      await context.resume()
    } catch {
      this.starting = false
      void context.close().catch(() => undefined)
      return false
    }
    if (generation !== this.generation) {
      void context.close().catch(() => undefined)
      return false
    }
    if (context.state !== 'running') {
      this.starting = false
      void context.close().catch(() => undefined)
      return false
    }
    this.context = context
    this.master = context.createGain()
    this.master.gain.value = 0
    this.limiter = context.createDynamicsCompressor()
    this.limiter.threshold.value = -12
    this.limiter.knee.value = 12
    this.limiter.ratio.value = 8
    this.limiter.attack.value = 0.003
    this.limiter.release.value = 0.22
    this.reverb = context.createConvolver()
    this.reverb.normalize = true
    this.reverb.buffer = this.createImpulse(context)
    this.reverbGain = context.createGain()
    this.reverbGain.gain.value = 0.9
    this.master.connect(this.limiter)
    this.limiter.connect(context.destination)
    this.reverb.connect(this.reverbGain)
    this.reverbGain.connect(this.master)
    const now = context.currentTime
    this.master.gain.setValueAtTime(0, now)
    this.master.gain.linearRampToValueAtTime(this.paused ? 0 : MASTER_LEVEL, now + 0.9)
    this.enabled = true
    this.starting = false
    const graph = this.createWorldGraph(this.world)
    this.current = graph
    graph.bus.gain.setValueAtTime(0, now)
    graph.bus.gain.linearRampToValueAtTime(WORLD_LEVEL[this.world], now + 1.1)
    return true
  }

  private crossfadeTo(world: SoundWorld): void {
    const context = this.context
    if (!context) return
    const next = this.createWorldGraph(world)
    const now = context.currentTime
    next.bus.gain.setValueAtTime(0, now)
    next.bus.gain.linearRampToValueAtTime(WORLD_LEVEL[world], now + CROSSFADE_SECONDS)
    const previous = this.current
    this.current = next
    if (!previous) return
    previous.alive = false
    previous.timers.forEach((timer) => window.clearInterval(timer))
    previous.timers = []
    holdParam(previous.bus.gain, now)
    previous.bus.gain.linearRampToValueAtTime(0, now + CROSSFADE_SECONDS)
    previous.cleanupTimer = window.setTimeout(() => {
      this.cleanupGraph(previous)
      this.retiring = this.retiring.filter((graph) => graph !== previous)
    }, (CROSSFADE_SECONDS + 0.35) * 1000)
    this.retiring.push(previous)
  }

  private createWorldGraph(world: SoundWorld): WorldGraph {
    const context = this.context as AudioContext
    const master = this.master as GainNode
    const reverb = this.reverb as ConvolverNode
    const bus = context.createGain()
    bus.gain.value = 0
    const send = context.createGain()
    send.gain.value = REVERB_SEND[world]
    bus.connect(master)
    bus.connect(send)
    send.connect(reverb)
    const graph: WorldGraph = { world, context, bus, send, sources: [], nodes: [], timers: [], alive: true }
    graph.nodes.push(bus, send)
    if (world === 'cosmos') this.buildCosmos(graph)
    else if (world === 'botopia') this.buildBotopia(graph)
    else if (world === 'morph') this.buildMorph(graph)
    else this.buildAbyss(graph)
    return graph
  }

  private cleanupGraph(graph: WorldGraph): void {
    graph.alive = false
    graph.timers.forEach((timer) => window.clearInterval(timer))
    graph.timers = []
    if (graph.cleanupTimer !== undefined) window.clearTimeout(graph.cleanupTimer)
    graph.sources.forEach((source) => {
      try { source.stop() } catch { /* already stopped */ }
      try { source.disconnect() } catch { /* already disconnected */ }
    })
    graph.sources = []
    graph.nodes.forEach((node) => {
      try { node.disconnect() } catch { /* already disconnected */ }
    })
    graph.nodes = []
  }

  private createImpulse(context: AudioContext): AudioBuffer {
    const seconds = 3
    const length = Math.max(1, Math.floor(context.sampleRate * seconds))
    const impulse = context.createBuffer(2, length, context.sampleRate)
    for (let channel = 0; channel < 2; channel += 1) {
      const data = impulse.getChannelData(channel)
      const random = seededRandom(1931 + channel * 977)
      let filtered = 0
      for (let i = 0; i < length; i += 1) {
        const time = i / length
        const decay = Math.pow(1 - time, 2.5)
        const attack = Math.min(1, i / (context.sampleRate * 0.014))
        const white = random() * 2 - 1
        filtered += (white - filtered) * 0.2
        data[i] = filtered * decay * attack
      }
    }
    return impulse
  }

  private trackSource(graph: WorldGraph, source: AudioScheduledSourceNode): void {
    graph.sources.push(source)
  }

  private trackNode(graph: WorldGraph, node: AudioNode): void {
    graph.nodes.push(node)
  }

  private addPad(graph: WorldGraph, options: PadOptions): void {
    const context = graph.context
    const now = context.currentTime
    const osc = context.createOscillator()
    osc.type = options.type ?? 'sine'
    osc.frequency.value = options.freq
    if (options.detune) osc.detune.value = options.detune
    let chain: AudioNode = osc
    this.trackSource(graph, osc)
    if (options.vibrato && options.vibratoRate) {
      const vibrato = context.createOscillator()
      vibrato.frequency.value = options.vibratoRate
      const vibratoGain = context.createGain()
      vibratoGain.gain.value = options.vibrato
      vibrato.connect(vibratoGain)
      vibratoGain.connect(osc.frequency)
      vibrato.start(now)
      this.trackSource(graph, vibrato)
      this.trackNode(graph, vibratoGain)
    }
    let filter: BiquadFilterNode | undefined
    if (options.lowpass) {
      filter = context.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = options.lowpass
      filter.Q.value = options.q ?? 0.4
      chain.connect(filter)
      chain = filter
      this.trackNode(graph, filter)
      if (options.filterSweep) {
        const sweep = context.createOscillator()
        sweep.frequency.value = 0.04
        const sweepGain = context.createGain()
        sweepGain.gain.value = options.filterSweep
        sweep.connect(sweepGain)
        sweepGain.connect(filter.frequency)
        sweep.start(now)
        this.trackSource(graph, sweep)
        this.trackNode(graph, sweepGain)
      }
    }
    const amp = context.createGain()
    const depth = Math.min(0.7, Math.max(0, options.lfoDepth ?? 0.3))
    amp.gain.value = options.gain * (1 - depth)
    chain.connect(amp)
    this.trackNode(graph, amp)
    if (depth > 0) {
      const lfo = context.createOscillator()
      lfo.frequency.value = options.lfoRate ?? 0.05
      const lfoGain = context.createGain()
      lfoGain.gain.value = options.gain * depth
      lfo.connect(lfoGain)
      lfoGain.connect(amp.gain)
      lfo.start(now)
      this.trackSource(graph, lfo)
      this.trackNode(graph, lfoGain)
    }
    let output: AudioNode = amp
    if (options.pan !== undefined || options.panDepth) {
      const panner = context.createStereoPanner()
      panner.pan.value = options.pan ?? 0
      amp.connect(panner)
      output = panner
      this.trackNode(graph, panner)
      if (options.panDepth) {
        const panLfo = context.createOscillator()
        panLfo.frequency.value = options.panRate ?? 0.04
        const panGain = context.createGain()
        panGain.gain.value = options.panDepth
        panLfo.connect(panGain)
        panGain.connect(panner.pan)
        panLfo.start(now)
        this.trackSource(graph, panLfo)
        this.trackNode(graph, panGain)
      }
    }
    output.connect(graph.bus)
    osc.start(now)
  }

  private playPadNote(graph: WorldGraph, time: number, options: PadNoteOptions): void {
    const context = graph.context
    const start = Math.max(time, context.currentTime + 0.01)
    const duration = Math.max(0.6, options.duration)
    const attack = Math.max(0.05, Math.min(options.attack ?? 2.2, duration * 0.4))
    const release = Math.max(0.1, Math.min(options.release ?? 2.6, duration - attack - 0.1))
    const end = start + duration
    const releaseStart = Math.max(start + attack + 0.05, end - release)
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = options.lowpass ?? 1000
    filter.Q.value = 0.35
    const panner = context.createStereoPanner()
    panner.pan.value = options.pan ?? 0
    filter.connect(panner)
    panner.connect(graph.bus)
    const nodes: AudioNode[] = [filter, panner]
    const sources: AudioScheduledSourceNode[] = []
    const detune = options.detune ?? 3
    const detunes = detune > 0 ? [-detune, detune] : [0]
    const level = options.gain / detunes.length
    const mainSources: OscillatorNode[] = []
    detunes.forEach((offset) => {
      const osc = context.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = options.freq
      osc.detune.value = offset
      const amp = context.createGain()
      amp.gain.setValueAtTime(0.0001, start)
      amp.gain.linearRampToValueAtTime(level, start + attack)
      amp.gain.setValueAtTime(level, releaseStart)
      amp.gain.linearRampToValueAtTime(0.0001, end)
      osc.connect(amp)
      amp.connect(filter)
      osc.start(start)
      osc.stop(end + 0.08)
      sources.push(osc)
      nodes.push(amp)
      mainSources.push(osc)
      if (options.vibratoCents && options.vibratoRate) {
        const vibrato = context.createOscillator()
        vibrato.type = 'sine'
        vibrato.frequency.value = options.vibratoRate
        const vibratoGain = context.createGain()
        vibratoGain.gain.value = options.vibratoCents
        vibrato.connect(vibratoGain)
        vibratoGain.connect(osc.detune)
        vibrato.start(start)
        vibrato.stop(end + 0.08)
        sources.push(vibrato)
        nodes.push(vibratoGain)
      }
    })
    sources.forEach((source) => this.trackSource(graph, source))
    nodes.forEach((node) => this.trackNode(graph, node))
    let pending = mainSources.length
    const cleanup = (): void => {
      pending -= 1
      if (pending > 0) return
      sources.forEach((source) => {
        try { source.disconnect() } catch { /* already disconnected */ }
        graph.sources = graph.sources.filter((item) => item !== source)
      })
      nodes.forEach((node) => {
        try { node.disconnect() } catch { /* already disconnected */ }
        graph.nodes = graph.nodes.filter((item) => item !== node)
      })
    }
    mainSources.forEach((source) => { source.onended = cleanup })
  }

  private playAdditiveNote(graph: WorldGraph, time: number, options: AdditiveOptions): void {
    const context = graph.context
    const start = Math.max(time, context.currentTime + 0.01)
    const attack = Math.max(0.006, options.attack ?? 0.015)
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = options.lowpass ?? 1800
    filter.Q.value = 0.3
    const panner = context.createStereoPanner()
    panner.pan.value = options.pan ?? 0
    filter.connect(panner)
    panner.connect(graph.bus)
    const nodes: AudioNode[] = [filter, panner]
    const sources: AudioScheduledSourceNode[] = []
    const mainSources: OscillatorNode[] = []
    options.partials.forEach((partial) => {
      const length = Math.max(attack + 0.08, partial.length)
      const osc = context.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = options.freq * partial.ratio
      const amp = context.createGain()
      const peak = Math.max(0.0003, options.gain * partial.level)
      amp.gain.setValueAtTime(0.0001, start)
      amp.gain.linearRampToValueAtTime(peak, start + attack)
      amp.gain.exponentialRampToValueAtTime(0.0001, start + length)
      osc.connect(amp)
      amp.connect(filter)
      osc.start(start)
      osc.stop(start + length + 0.08)
      sources.push(osc)
      nodes.push(amp)
      mainSources.push(osc)
    })
    sources.forEach((source) => this.trackSource(graph, source))
    nodes.forEach((node) => this.trackNode(graph, node))
    let pending = mainSources.length
    const cleanup = (): void => {
      pending -= 1
      if (pending > 0) return
      sources.forEach((source) => {
        try { source.disconnect() } catch { /* already disconnected */ }
        graph.sources = graph.sources.filter((item) => item !== source)
      })
      nodes.forEach((node) => {
        try { node.disconnect() } catch { /* already disconnected */ }
        graph.nodes = graph.nodes.filter((item) => item !== node)
      })
    }
    mainSources.forEach((source) => { source.onended = cleanup })
  }

  private playChord(graph: WorldGraph, time: number, freqs: number[], options: {
    gain: number
    duration: number
    attack: number
    release: number
    lowpass: number
    detune?: number
    vibratoCents?: number
    vibratoRate?: number
  }): void {
    const pans = [-0.22, 0.16, -0.08, 0.22, 0.02, -0.14]
    freqs.forEach((freq, index) => {
      this.playPadNote(graph, time, {
        freq,
        gain: options.gain,
        duration: options.duration,
        attack: options.attack,
        release: options.release,
        pan: pans[index % pans.length],
        detune: options.detune ?? 3,
        lowpass: options.lowpass * (freq < 130 ? 0.78 : freq < 200 ? 0.9 : 1),
        vibratoCents: options.vibratoCents,
        vibratoRate: options.vibratoRate,
      })
    })
  }

  private startSequencer(graph: WorldGraph, stepSeconds: number, lookahead: number, trigger: (step: number, time: number, cycle: number) => void, patternLength: number): void {
    const context = graph.context
    let nextTime = context.currentTime + 0.7
    let step = 0
    const tick = (): void => {
      if (!graph.alive) return
      while (nextTime < context.currentTime + lookahead) {
        trigger(step % patternLength, nextTime, Math.floor(step / patternLength))
        step += 1
        nextTime += stepSeconds
      }
    }
    tick()
    const timer = window.setInterval(tick, 120)
    graph.timers.push(timer)
  }

  private buildCosmos(graph: WorldGraph): void {
    this.addPad(graph, { freq: 73.42, gain: 0.012, lowpass: 260, pan: 0, lfoRate: 0.025, lfoDepth: 0.28 })
    this.addPad(graph, { freq: 110, gain: 0.02, lowpass: 480, pan: -0.2, lfoRate: 0.04, lfoDepth: 0.3, vibrato: 0.2, vibratoRate: 0.05 })
    this.addPad(graph, { freq: 146.83, gain: 0.022, lowpass: 680, pan: 0.18, lfoRate: 0.05, lfoDepth: 0.32, detune: 2 })
    this.addPad(graph, { freq: 220, gain: 0.018, lowpass: 900, pan: -0.15, lfoRate: 0.06, lfoDepth: 0.34 })
    this.addPad(graph, { freq: 369.99, gain: 0.012, lowpass: 1300, pan: 0.3, lfoRate: 0.07, lfoDepth: 0.4 })
    this.addPad(graph, { freq: 587.33, gain: 0.012, pan: -0.35, lfoRate: 0.09, lfoDepth: 0.62, panRate: 0.04, panDepth: 0.22 })
    this.addPad(graph, { freq: 659.25, gain: 0.011, pan: 0.1, lfoRate: 0.08, lfoDepth: 0.6 })
    this.addPad(graph, { freq: 880, gain: 0.012, pan: 0.35, lfoRate: 0.105, lfoDepth: 0.66, panRate: 0.045, panDepth: 0.22 })
    this.startSequencer(graph, 10, 0.6, (_step, time, cycle) => {
      this.playChord(graph, time, COSMOS_CHORDS[cycle % COSMOS_CHORDS.length], {
        gain: 0.011,
        duration: 11.4,
        attack: 3,
        release: 3.4,
        lowpass: 1000,
        detune: 3.5,
        vibratoCents: 1.5,
        vibratoRate: 0.05,
      })
    }, 1)
    const melody = [587.33, 880, 739.99, 1174.66, 659.25, 880, 587.33, 987.77]
    this.startSequencer(graph, 2, 0.6, (step, time, cycle) => {
      const freq = melody[(step + cycle * 3) % melody.length]
      if (!freq) return
      this.playAdditiveNote(graph, time, {
        freq,
        gain: step % 2 === 0 ? 0.06 : 0.048,
        attack: 0.03,
        pan: step % 2 === 0 ? -0.32 : 0.32,
        lowpass: 2700,
        partials: [
          { ratio: 1, level: 1, length: 3.6 },
          { ratio: 2, level: 0.34, length: 2 },
          { ratio: 3, level: 0.13, length: 1.2 },
        ],
      })
    }, melody.length)
  }

  private buildBotopia(graph: WorldGraph): void {
    this.addPad(graph, { freq: 146.83, gain: 0.008, lowpass: 600, pan: -0.15, lfoRate: 0.05, lfoDepth: 0.3 })
    this.addPad(graph, { freq: 185, gain: 0.007, lowpass: 700, pan: 0.05, lfoRate: 0.045, lfoDepth: 0.3 })
    this.addPad(graph, { freq: 220, gain: 0.01, lowpass: 800, pan: 0.2, lfoRate: 0.06, lfoDepth: 0.34 })
    const phraseA = [587.33, 0, 739.99, 880, 0, 659.25, 739.99, 0, 880, 0, 739.99, 659.25, 587.33, 493.88, 440, 0]
    const phraseB = [880, 0, 739.99, 659.25, 0, 587.33, 659.25, 739.99, 0, 880, 987.77, 880, 739.99, 0, 659.25, 0]
    const bassRoots = [293.66, 246.94, 196, 220]
    this.startSequencer(graph, 0.48, 0.4, (step, time, cycle) => {
      if (step === 0) {
        this.playChord(graph, time, BOTOPIA_CHORDS[cycle % BOTOPIA_CHORDS.length], {
          gain: 0.01,
          duration: 8.8,
          attack: 2,
          release: 2.4,
          lowpass: 850,
          detune: 2.5,
          vibratoCents: 1,
          vibratoRate: 0.05,
        })
      }
      if (step === 0 || step === 8) {
        this.playAdditiveNote(graph, time, {
          freq: bassRoots[cycle % bassRoots.length],
          gain: 0.05,
          attack: 0.012,
          pan: step === 0 ? -0.12 : 0.12,
          lowpass: 1100,
          partials: [
            { ratio: 1, level: 1, length: 1.8 },
            { ratio: 2, level: 0.18, length: 1 },
            { ratio: 3, level: 0.05, length: 0.6 },
          ],
        })
      }
      const phrase = cycle % 2 === 0 ? phraseA : phraseB
      const freq = phrase[step]
      if (!freq) return
      this.playAdditiveNote(graph, time, {
        freq,
        gain: step % 4 === 0 ? 0.065 : 0.05,
        attack: 0.007,
        pan: step % 2 === 0 ? -0.28 : 0.28,
        lowpass: 2200,
        partials: [
          { ratio: 1, level: 1, length: 2.3 },
          { ratio: 2, level: 0.36, length: 1.3 },
          { ratio: 3, level: 0.13, length: 0.8 },
        ],
      })
    }, 16)
  }

  private buildMorph(graph: WorldGraph): void {
    this.addPad(graph, { freq: 73.42, gain: 0.008, lowpass: 260, pan: 0, lfoRate: 0.03, lfoDepth: 0.25 })
    this.addPad(graph, { freq: 110, gain: 0.009, lowpass: 450, pan: -0.1, lfoRate: 0.04, lfoDepth: 0.3 })
    this.addPad(graph, { freq: 146.83, gain: 0.012, lowpass: 650, pan: 0.15, lfoRate: 0.045, lfoDepth: 0.32 })
    this.addPad(graph, { freq: 220, gain: 0.01, lowpass: 850, pan: -0.2, lfoRate: 0.055, lfoDepth: 0.34 })
    this.addPad(graph, { freq: 369.99, gain: 0.006, lowpass: 1200, pan: 0.25, lfoRate: 0.065, lfoDepth: 0.42 })
    const pianoPartials: Partial[] = [
      { ratio: 1, level: 1, length: 4.2 },
      { ratio: 2, level: 0.26, length: 2.2 },
      { ratio: 3, level: 0.09, length: 1.4 },
      { ratio: 4, level: 0.035, length: 0.9 },
      { ratio: 5, level: 0.012, length: 0.6 },
    ]
    const phraseA = [293.66, 0, 369.99, 440, 0, 493.88, 440, 0]
    const phraseB = [369.99, 0, 440, 329.63, 0, 293.66, 0, 0]
    const phraseC = [440, 0, 493.88, 369.99, 0, 329.63, 293.66, 0]
    const phrases = [phraseA, phraseB, phraseC]
    const roots = [146.83, 123.47, 98, 110]
    const fifths = [220, 185, 146.83, 164.81]
    this.startSequencer(graph, 1.15, 0.5, (step, time, cycle) => {
      if (step === 0) {
        this.playChord(graph, time, MORPH_CHORDS[cycle % MORPH_CHORDS.length], {
          gain: 0.01,
          duration: 10.6,
          attack: 2.4,
          release: 2.8,
          lowpass: 1000,
          detune: 3,
          vibratoCents: 1.2,
          vibratoRate: 0.04,
        })
        this.playAdditiveNote(graph, time, {
          freq: roots[cycle % roots.length],
          gain: 0.046,
          attack: 0.02,
          pan: -0.08,
          lowpass: 800,
          partials: [
            { ratio: 1, level: 1, length: 4.8 },
            { ratio: 2, level: 0.2, length: 2.4 },
            { ratio: 3, level: 0.06, length: 1.4 },
          ],
        })
      }
      if (step === 4) {
        this.playAdditiveNote(graph, time, {
          freq: fifths[cycle % fifths.length],
          gain: 0.04,
          attack: 0.02,
          pan: 0.1,
          lowpass: 850,
          partials: [
            { ratio: 1, level: 1, length: 3.8 },
            { ratio: 2, level: 0.18, length: 2 },
            { ratio: 3, level: 0.05, length: 1.2 },
          ],
        })
      }
      const phrase = phrases[cycle % phrases.length]
      const freq = phrase[step]
      if (!freq) return
      this.playAdditiveNote(graph, time, {
        freq,
        gain: step % 2 === 0 ? 0.075 : 0.06,
        attack: 0.018,
        pan: step % 2 === 0 ? -0.16 : 0.16,
        lowpass: 1700,
        partials: pianoPartials,
      })
    }, 8)
  }

  private buildAbyss(graph: WorldGraph): void {
    this.addPad(graph, { freq: 61.74, gain: 0.012, lowpass: 220, pan: 0, lfoRate: 0.025, lfoDepth: 0.3 })
    this.addPad(graph, { freq: 82.41, gain: 0.018, lowpass: 300, pan: -0.15, lfoRate: 0.03, lfoDepth: 0.3 })
    this.addPad(graph, { freq: 123.47, gain: 0.022, lowpass: 500, pan: 0.2, lfoRate: 0.04, lfoDepth: 0.34, vibrato: 1.2, vibratoRate: 0.05 })
    this.addPad(graph, { freq: 146.83, gain: 0.018, lowpass: 650, pan: 0.1, lfoRate: 0.035, lfoDepth: 0.36 })
    this.addPad(graph, { freq: 185, gain: 0.02, lowpass: 750, pan: -0.15, lfoRate: 0.045, lfoDepth: 0.4, vibrato: 1.5, vibratoRate: 0.045 })
    this.addPad(graph, { freq: 293.66, gain: 0.014, lowpass: 1000, pan: -0.3, lfoRate: 0.06, lfoDepth: 0.58, panRate: 0.03, panDepth: 0.22 })
    this.addPad(graph, { freq: 369.99, gain: 0.012, lowpass: 1100, pan: 0.3, lfoRate: 0.07, lfoDepth: 0.6, panRate: 0.035, panDepth: 0.22 })
    this.startSequencer(graph, 10.5, 0.7, (_step, time, cycle) => {
      this.playChord(graph, time, ABYSS_CHORDS[cycle % ABYSS_CHORDS.length], {
        gain: 0.013,
        duration: 12.4,
        attack: 3.8,
        release: 4,
        lowpass: 800,
        detune: 5,
        vibratoCents: 2.5,
        vibratoRate: 0.045,
      })
    }, 1)
    const glassNotes = [293.66, 0, 369.99, 0, 220, 0, 329.63, 0]
    this.startSequencer(graph, 3, 0.6, (step, time, cycle) => {
      const freq = glassNotes[(step + cycle * 2) % glassNotes.length]
      if (!freq) return
      this.playAdditiveNote(graph, time, {
        freq,
        gain: 0.05,
        attack: 0.06,
        pan: step % 2 === 0 ? -0.25 : 0.25,
        lowpass: 1700,
        partials: [
          { ratio: 1, level: 1, length: 4.4 },
          { ratio: 2, level: 0.28, length: 2.2 },
          { ratio: 3, level: 0.09, length: 1.3 },
        ],
      })
    }, glassNotes.length)
  }
}
