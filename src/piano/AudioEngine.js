/**
 * Simple polyphonic synth built on the Web Audio API. The AudioContext is
 * created lazily on first use to satisfy browser autoplay policies.
 *
 * Signal flow:
 *   note -> filter -> gain -> master
 *   master -> [FX bus: distortion -> compression -> flanger -> phaser -> chorus -> delay -> reverb]
 *          -> compressor -> destination
 *
 * Each instrument is a small recipe of oscillators + a filter envelope, and
 * the FX bus is a shared, globally-routed effects chain.
 * FX levels are 1-10 (10%–100% wet mix).
 */
const INSTRUMENTS = {
  grandPiano: {
    oscillators: [
      { type: 'triangle', gain: 1 },
      { type: 'sine', gain: 0.32, mult: 2 },
      { type: 'sine', gain: 0.12, mult: 4 },
    ],
    filter: { type: 'lowpass', freq: (f) => Math.min(f * 6, 8500) },
    attack: 0.008,
    decayTo: 0.22,
    decayTime: 0.45,
    release: 0.4,
    sustainRelease: 2.4,
  },
  acousticPiano: {
    oscillators: [
      { type: 'triangle', gain: 1 },
      { type: 'sine', gain: 0.3, mult: 2 },
      { type: 'sine', gain: 0.18, mult: 3.01 },
    ],
    filter: { type: 'lowpass', freq: (f) => Math.min(f * 7, 9000) },
    attack: 0.009,
    decayTo: 0.26,
    decayTime: 0.38,
    release: 0.38,
    sustainRelease: 2.2,
  },
  clavinet: {
    oscillators: [
      { type: 'square', gain: 0.6 },
      { type: 'square', gain: 0.4, mult: 1.01 },
    ],
    filter: { type: 'lowpass', freq: (f) => Math.min(f * 7, 8000), q: 4 },
    attack: 0.002,
    decayTo: 0.12,
    decayTime: 0.12,
    release: 0.12,
    sustainRelease: 0.5,
  },
  electricPiano: {
    oscillators: [
      { type: 'sine', gain: 1 },
      { type: 'sine', gain: 0.4, mult: 2 },
      { type: 'triangle', gain: 0.2, mult: 3.01 },
    ],
    filter: { type: 'lowpass', freq: (f) => Math.min(f * 5, 8000), q: 1 },
    attack: 0.005,
    decayTo: 0.2,
    decayTime: 0.5,
    release: 0.5,
    sustainRelease: 2.0,
    vibrato: { rate: 5.5, depth: 2 },
  },
  organ: {
    oscillators: [
      { type: 'sine', gain: 0.5 },
      { type: 'sine', gain: 0.3, mult: 2 },
      { type: 'sine', gain: 0.2, mult: 3 },
      { type: 'square', gain: 0.12, mult: 4 },
    ],
    filter: { type: 'lowpass', freq: (f) => Math.min(f * 8, 9000), q: 1 },
    attack: 0.005,
    decayTo: 0.35,
    decayTime: 0.05,
    release: 0.15,
    sustainRelease: 0.6,
  },
  strings: {
    oscillators: [
      { type: 'sawtooth', gain: 0.5 },
      { type: 'sawtooth', gain: 0.5, detune: 8 },
      { type: 'sine', gain: 0.2 },
    ],
    filter: { type: 'lowpass', freq: (f) => Math.min(f * 3, 5000) },
    attack: 0.08,
    decayTo: 0.3,
    decayTime: 0.6,
    release: 0.6,
    sustainRelease: 2.6,
    vibrato: { rate: 5, depth: 4 },
  },
  brass: {
    oscillators: [
      { type: 'sawtooth', gain: 0.6 },
      { type: 'square', gain: 0.2 },
    ],
    filter: { type: 'lowpass', freq: (f) => Math.min(f * 4, 6000), q: 2 },
    attack: 0.04,
    decayTo: 0.35,
    decayTime: 0.3,
    release: 0.4,
    sustainRelease: 2.4,
  },
  guitar: {
    oscillators: [
      { type: 'triangle', gain: 0.6 },
      { type: 'sine', gain: 0.28, mult: 2 },
      { type: 'square', gain: 0.14, mult: 3 },
    ],
    filter: { type: 'lowpass', freq: (f) => Math.min(f * 5, 7000), q: 2 },
    attack: 0.004,
    decayTo: 0.18,
    decayTime: 0.25,
    release: 0.3,
    sustainRelease: 1.1,
  },
  bass: {
    oscillators: [
      { type: 'sine', gain: 0.72 },
      { type: 'triangle', gain: 0.38 },
      { type: 'sine', gain: 0.18, mult: 2 },
    ],
    filter: { type: 'lowpass', freq: (f) => Math.min(f * 2.2, 1200) },
    attack: 0.012,
    decayTo: 0.33,
    decayTime: 0.22,
    release: 0.32,
    sustainRelease: 1.0,
  },
  synth: {
    oscillators: [
      { type: 'square', gain: 0.4 },
      { type: 'sawtooth', gain: 0.4, detune: -10 },
      { type: 'sawtooth', gain: 0.4, detune: 10 },
    ],
    filter: { type: 'lowpass', freq: (f) => Math.min(f * 5, 9000), q: 6 },
    attack: 0.005,
    decayTo: 0.3,
    decayTime: 0.2,
    release: 0.3,
    sustainRelease: 1.8,
  },
}

// Backwards compat aliases (old keys -> new)
INSTRUMENTS.piano = INSTRUMENTS.grandPiano
INSTRUMENTS.string = INSTRUMENTS.strings
INSTRUMENTS.epiano = INSTRUMENTS.electricPiano
INSTRUMENTS.orchestra = INSTRUMENTS.strings
INSTRUMENTS.leads = INSTRUMENTS.synth
INSTRUMENTS.pads = INSTRUMENTS.synth

// Recommended effects per instrument.
export const FX_PRESETS = {
  grandPiano: { reverb: true, delay: false, chorus: false, phaser: false, flanger: false, compression: false, distortion: false },
  acousticPiano: { reverb: true, delay: false, chorus: false, phaser: false, flanger: false, compression: false, distortion: false },
  clavinet: { reverb: false, delay: false, chorus: false, phaser: false, flanger: true, compression: false, distortion: true },
  electricPiano: { reverb: true, delay: false, chorus: true, phaser: false, flanger: false, compression: false, distortion: false },
  organ: { reverb: true, delay: false, chorus: false, phaser: false, flanger: false, compression: true, distortion: true },
  strings: { reverb: true, delay: false, chorus: true, phaser: false, flanger: false, compression: false, distortion: false },
  brass: { reverb: true, delay: true, chorus: false, phaser: false, flanger: false, compression: false, distortion: false },
  guitar: { reverb: true, delay: false, chorus: true, phaser: false, flanger: false, compression: false, distortion: false },
  bass: { reverb: false, delay: false, chorus: false, phaser: false, flanger: false, compression: true, distortion: false },
  synth: { reverb: true, delay: true, chorus: false, phaser: true, flanger: false, compression: false, distortion: false },
}
// Aliases for old persisted values
FX_PRESETS.piano = FX_PRESETS.grandPiano
FX_PRESETS.string = FX_PRESETS.strings
FX_PRESETS.epiano = FX_PRESETS.electricPiano
FX_PRESETS.orchestra = FX_PRESETS.strings
FX_PRESETS.leads = FX_PRESETS.synth
FX_PRESETS.pads = FX_PRESETS.synth

export class AudioEngine {
  constructor() {
    this.context = null
    this.instrument = 'grandPiano'
    this.fxEnabled = { reverb: true, delay: false, chorus: false, phaser: false, flanger: false, compression: false, distortion: false }
    this.fxLevels = { reverb: 0.6, delay: 0.4, chorus: 0.5, phaser: 0.6, flanger: 0.5, compression: 0.5, distortion: 0.4 }
    this.eqLevels = { low: 5.5, mid: 5.5, high: 5.5 }
    // midi -> { oscillators, lfo, gain, sustain, release, sustainRelease }
    this.activeNotes = new Map()
  }

  setInstrument(name) {
    if (INSTRUMENTS[name]) this.instrument = name
  }

  #ensureContext() {
    if (!this.context) {
      this.context = new (window.AudioContext || window.webkitAudioContext)()
      this.master = this.context.createGain()
      this.master.gain.value = 0.5
      this.#buildFx()
      this.#buildEq()
      this.master.connect(this.fxInput)
      this.fxOutput.connect(this.eqLow)
      this.eqLow.connect(this.eqMid)
      this.eqMid.connect(this.eqHigh)
      this.eqHigh.connect(this.fxComp)
      this.fxComp.connect(this.context.destination)
      this.applyFx()
      this.applyEq()
    }
    if (this.context.state === 'suspended') {
      this.context.resume()
    }
  }

  // --- effects bus -------------------------------------------------------

  #buildFx() {
    const ctx = this.context
    this.fxInput = ctx.createGain()
    this.fxStages = {}
    const order = ['distortion', 'compression', 'flanger', 'phaser', 'chorus', 'delay', 'reverb']
    let prev = this.fxInput
    for (const name of order) {
      const stage = this.#createStage(name)
      prev.connect(stage.input)
      this.fxStages[name] = stage
      prev = stage.output
    }
    this.fxOutput = prev
    this.fxComp = ctx.createDynamicsCompressor()
    this.fxComp.threshold.value = -10
    this.fxComp.knee.value = 24
    this.fxComp.ratio.value = 4
    this.fxComp.attack.value = 0.005
    this.fxComp.release.value = 0.25
  }

  #buildEq() {
    const ctx = this.context
    this.eqLow = ctx.createBiquadFilter()
    this.eqLow.type = 'lowshelf'
    this.eqLow.frequency.value = 320
    this.eqLow.gain.value = 0

    this.eqMid = ctx.createBiquadFilter()
    this.eqMid.type = 'peaking'
    this.eqMid.frequency.value = 1000
    this.eqMid.Q.value = 0.8
    this.eqMid.gain.value = 0

    this.eqHigh = ctx.createBiquadFilter()
    this.eqHigh.type = 'highshelf'
    this.eqHigh.frequency.value = 3200
    this.eqHigh.gain.value = 0
  }

  #eqLevelToGain(level) {
    // 5 => 0dB, 1 => -12dB, 10 => +12dB (piecewise linear)
    const v = Math.min(10, Math.max(1, level))
    if (v <= 5) return (v - 5) * 3 // -12 .. 0
    return (v - 5) * 2.4 // 0 .. +12
  }

  applyEq(levels) {
    if (levels) this.eqLevels = { ...this.eqLevels, ...levels }
    if (!this.context) return
    const now = this.context.currentTime
    const l = this.eqLevels || {}
    this.eqLow.gain.setTargetAtTime(this.#eqLevelToGain(l.low ?? 5), now, 0.02)
    this.eqMid.gain.setTargetAtTime(this.#eqLevelToGain(l.mid ?? 5), now, 0.02)
    this.eqHigh.gain.setTargetAtTime(this.#eqLevelToGain(l.high ?? 5), now, 0.02)
  }

  #createStage(name) {
    const ctx = this.context
    const input = ctx.createGain()
    const output = ctx.createGain()
    const dry = ctx.createGain()
    dry.gain.value = 1
    const wet = ctx.createGain()
    wet.gain.value = 0
    input.connect(dry)
    dry.connect(output)

    let amount = 0.5
    switch (name) {
      case 'reverb': {
        const conv = ctx.createConvolver()
        conv.buffer = this.#makeImpulse(2.6, 2.2)
        input.connect(conv)
        conv.connect(wet)
        amount = 0.55
        break
      }
      case 'chorus': {
        const delay = ctx.createDelay(0.05)
        delay.delayTime.value = 0.025
        const lfo = ctx.createOscillator()
        lfo.frequency.value = 0.8
        const lg = ctx.createGain()
        lg.gain.value = 0.006
        lfo.connect(lg)
        lg.connect(delay.delayTime)
        const lvl = ctx.createGain()
        lvl.gain.value = 0.6
        input.connect(delay)
        delay.connect(lvl)
        lvl.connect(wet)
        lfo.start()
        amount = 0.5
        break
      }
      case 'delay': {
        const delay = ctx.createDelay(1.0)
        delay.delayTime.value = 0.32
        const fb = ctx.createGain()
        fb.gain.value = 0.35
        input.connect(delay)
        delay.connect(fb)
        fb.connect(delay)
        delay.connect(wet)
        amount = 0.4
        break
      }
      case 'phaser': {
        const lfo = ctx.createOscillator()
        lfo.frequency.value = 0.5
        const lg = ctx.createGain()
        lg.gain.value = 500
        lfo.connect(lg)
        let prevN = input
        for (let i = 0; i < 4; i++) {
          const ap = ctx.createBiquadFilter()
          ap.type = 'allpass'
          ap.frequency.value = 350 + i * 250
          ap.Q.value = 4
          lg.connect(ap.frequency)
          prevN.connect(ap)
          prevN = ap
        }
        prevN.connect(wet)
        lfo.start()
        amount = 0.6
        break
      }
      case 'flanger': {
        const delay = ctx.createDelay(0.02)
        delay.delayTime.value = 0.005
        const lfo = ctx.createOscillator()
        lfo.frequency.value = 0.25
        const lg = ctx.createGain()
        lg.gain.value = 0.0025
        lfo.connect(lg)
        lg.connect(delay.delayTime)
        const fb = ctx.createGain()
        fb.gain.value = 0.35
        const lvl = ctx.createGain()
        lvl.gain.value = 0.7
        input.connect(delay)
        delay.connect(fb)
        fb.connect(delay)
        delay.connect(lvl)
        lvl.connect(wet)
        lfo.start()
        amount = 0.5
        break
      }
      case 'compression': {
        const comp = ctx.createDynamicsCompressor()
        comp.threshold.value = -24
        comp.knee.value = 18
        comp.ratio.value = 6
        comp.attack.value = 0.003
        comp.release.value = 0.12
        input.connect(comp)
        comp.connect(wet)
        amount = 0.5
        break
      }
      case 'distortion': {
        const shaper = ctx.createWaveShaper()
        shaper.curve = this.#makeDistortionCurve(30)
        shaper.oversample = '4x'
        const lvl = ctx.createGain()
        lvl.gain.value = 0.6
        input.connect(shaper)
        shaper.connect(lvl)
        lvl.connect(wet)
        amount = 0.4
        break
      }
    }

    wet.connect(output)
    return { input, output, wet, amount }
  }

  #makeImpulse(seconds, decay) {
    const rate = this.context.sampleRate
    const len = Math.floor(rate * seconds)
    const buf = this.context.createBuffer(2, len, rate)
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch)
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay)
      }
    }
    return buf
  }

  #makeDistortionCurve(amount) {
    const n = 1024
    const curve = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1
      curve[i] = ((3 + amount) * x * 20 * Math.PI) / 180 / (Math.PI + amount * Math.abs(x))
    }
    return curve
  }

  applyFx(enabled, levels) {
    if (enabled) this.fxEnabled = enabled
    if (levels) this.fxLevels = levels
    if (!this.context) return
    const now = this.context.currentTime
    const e = this.fxEnabled || {}
    const l = this.fxLevels || {}
    for (const [name, stage] of Object.entries(this.fxStages)) {
      const target = e[name] ? (l[name] ?? stage.amount) : 0
      stage.wet.gain.setTargetAtTime(target, now, 0.02)
    }
  }

  // --- voices ------------------------------------------------------------

  noteOn(midi, frequency, sustain = false) {
    this.#ensureContext()
    if (this.activeNotes.has(midi)) return

    const now = this.context.currentTime
    const preset = INSTRUMENTS[this.instrument] || INSTRUMENTS.grandPiano

    const gain = this.context.createGain()
    const filter = this.context.createBiquadFilter()
    filter.type = preset.filter.type
    filter.frequency.value = preset.filter.freq(frequency)
    if (preset.filter.q) filter.Q.value = preset.filter.q

    let lfo = null
    let lfoGain = null
    if (preset.vibrato) {
      lfo = this.context.createOscillator()
      lfo.frequency.value = preset.vibrato.rate
      lfoGain = this.context.createGain()
      lfoGain.gain.value = preset.vibrato.depth
      lfo.connect(lfoGain)
    }

    const oscNodes = []
    for (const o of preset.oscillators) {
      const osc = this.context.createOscillator()
      osc.type = o.type
      osc.frequency.value = frequency * (o.mult || 1)
      if (o.detune) osc.detune.value = o.detune
      const og = this.context.createGain()
      og.gain.value = o.gain
      osc.connect(og)
      og.connect(filter)
      if (lfoGain) lfoGain.connect(osc.detune)
      oscNodes.push(osc)
    }
    if (lfo) lfo.start(now)

    filter.connect(gain)
    gain.connect(this.master)

    // Attack / decay for the instrument's character.
    const peak = 0.5
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(peak, now + preset.attack)
    gain.gain.exponentialRampToValueAtTime(
      preset.decayTo,
      now + preset.attack + preset.decayTime,
    )

    for (const osc of oscNodes) osc.start(now)

    this.activeNotes.set(midi, {
      oscillators: oscNodes,
      lfo,
      gain,
      sustain,
      release: preset.release,
      sustainRelease: preset.sustainRelease,
    })
  }

  noteOff(midi) {
    const note = this.activeNotes.get(midi)
    if (!note) return
    this.activeNotes.delete(midi)

    const now = this.context.currentTime
    const release = note.sustain ? note.sustainRelease : note.release
    const g = note.gain.gain
    g.cancelScheduledValues(now)
    const current = g.value > 0.0001 ? g.value : 0.0001
    g.setValueAtTime(current, now)
    // Exponential decay for a natural tail, then a short linear ramp to
    // absolute zero so the oscillator's hard stop is completely silent.
    g.exponentialRampToValueAtTime(0.0001, now + release)
    g.linearRampToValueAtTime(0, now + release + 0.03)
    for (const osc of note.oscillators) {
      osc.stop(now + release + 0.05)
    }
    if (note.lfo) note.lfo.stop(now + release + 0.05)
  }

  /** Silence everything immediately (used when re-rendering/sustaining off). */
  releaseAll() {
    for (const midi of [...this.activeNotes.keys()]) {
      this.noteOff(midi)
    }
  }
}
