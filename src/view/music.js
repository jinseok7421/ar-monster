// Quiet music, made on the spot like every other sound: long low tones and a few plucked notes out of five that always
// go together, so that chance can play them. It stays under the sounds a player has to hear.
const D = 146.83, STEPS = [0, 3, 5, 7, 10] // semitones over D: the scale of the old Korean laments
const note = (i) => D * 2 ** ((STEPS[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5)) / 12)

// pause: seconds between two plucks; beat: seconds between two drums, 0 for none; low: how dark the tones are.
// gain: measured, not guessed: in a fight the music has to stay well below the quietest warning (tests/sound_page.py).
export const MOODS = {
  calm: { pause: [1.5, 3.4], beat: 0, low: 900, gain: 0.45, from: 3, to: 10 },
  fight: { pause: [0.71, 1.42], beat: 0.71, low: 700, gain: 0.15, from: 0, to: 8 },
  dark: { pause: [1.42, 2.84], beat: 0.71, low: 420, gain: 0.17, from: -2, to: 5 },
}

export class Music {
  constructor(ctx, out) {
    this.ctx = ctx
    this.bus = ctx.createGain()
    this.bus.gain.value = 0
    const echo = ctx.createDelay(1), back = ctx.createGain(), soft = ctx.createBiquadFilter()
    echo.delayTime.value = 0.355; back.gain.value = 0.38; soft.type = 'lowpass'; soft.frequency.value = 1700
    this.wet = ctx.createGain(); this.wet.gain.value = 0.5
    this.wet.connect(echo).connect(soft).connect(back).connect(echo)
    soft.connect(this.bus)
    this.bus.connect(out)
    this.at = { tone: 0, pluck: 0, beat: 0 }
    this.step = 5
    this.root = 0
  }

  // Plays on up to a little ahead of now. Called with every picture; when that ends, so does the music.
  update(mood, loud = 1, now = this.ctx.currentTime, ahead = 0.25) {
    const m = MOODS[mood], { at } = this
    const gain = m ? m.gain * loud : 0
    if (gain !== this.gain) this.bus.gain.setTargetAtTime(this.gain = gain, now, 0.6)
    if (!m || !loud) return
    for (const k in at) if (at[k] < now - 1) at[k] = now + 0.1 // after a break it starts anew instead of catching up
    while (at.tone < now + ahead) { this.tone(at.tone, m); at.tone += 5.68 }
    while (at.pluck < now + ahead) {
      this.step += Math.round((Math.random() - 0.5) * 5)
      if (this.step < m.from) this.step = m.from + 1
      if (this.step > m.to) this.step = m.to - 1
      this.pluck(at.pluck, note(this.step), 0.5 + Math.random() * 0.5)
      const [a, b] = m.pause
      at.pluck += m.beat ? a * (1 + Math.floor(Math.random() * Math.round(b / a))) : a + Math.random() * (b - a)
    }
    while (at.beat < now + ahead) { if (m.beat) { this.drum(at.beat, this.count = ((this.count || 0) + 1) % 8) } at.beat += m.beat || 0.71 }
  }

  tone(t, m) {
    const { ctx } = this, g = ctx.createGain(), f = ctx.createBiquadFilter()
    this.root = this.root ? 0 : Math.random() < 0.5 ? 0 : -2
    f.type = 'lowpass'; f.frequency.value = m.low
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 2.2); g.gain.linearRampToValueAtTime(0, t + 7.6)
    for (const [k, off] of [[0, -3], [0, 4], [7, 0]]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = D * 2 ** ((k + this.root) / 12); o.detune.value = off
      o.connect(f); o.start(t); o.stop(t + 7.7)
    }
    f.connect(g).connect(this.bus)
  }

  pluck(t, hz, k) {
    const { ctx } = this, g = ctx.createGain()
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13 * k, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0006, t + 2.4)
    for (const [n, share] of [[1, 1], [2.003, 0.35], [3.01, 0.16]]) {
      const o = ctx.createOscillator(), s = ctx.createGain(); o.frequency.setValueAtTime(hz * n * 1.012, t); o.frequency.exponentialRampToValueAtTime(hz * n, t + 0.07) // bent a little, as a finger bends a string
      s.gain.value = share; o.connect(s).connect(g); o.start(t); o.stop(t + 2.45)
    }
    g.connect(this.bus); g.connect(this.wet)
  }

  drum(t, i) {
    const k = [1, 0, 0.45, 0, 0.75, 0, 0.45, 0.3][i]
    if (!k) return
    const { ctx } = this, o = ctx.createOscillator(), g = ctx.createGain()
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(62, t + 0.14)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.2 * k, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0006, t + 0.38)
    o.connect(g).connect(this.bus); o.start(t); o.stop(t + 0.4)
  }
}
