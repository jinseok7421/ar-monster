// Every sound is made on the spot. Sounds with a place come from that direction,
// which is how the player notices a monster that is out of view.
import { Music } from './music.js'

let music = null, ctx = null, out = null, muffle = null, noiseBuffer = null
const ears = { x: 0, y: 1.4, z: 0 }

let volume = 1
export function setVolume(k) { volume = k; if (ctx) out.gain.setTargetAtTime(0.9 * k, ctx.currentTime, 0.03) }
export function unlockSound() {
  // Without this an iPhone switched to silent plays nothing.
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch { /* older Safari */ }
  const Context = window.AudioContext || window.webkitAudioContext
  if (!Context) return Promise.resolve() // no sound here: play on in silence
  if (!ctx) {
    ctx = new Context()
    muffle = ctx.createBiquadFilter()
    muffle.type = 'lowpass'
    muffle.frequency.value = 18000
    const press = ctx.createDynamicsCompressor()
    out = ctx.createGain()
    out.gain.value = 0.9 * volume
    const room = ctx.createGain()
    room.gain.value = 0.87 // the press lets the first moment of a crash through: keep it from breaking up
    out.connect(muffle).connect(press).connect(room).connect(ctx.destination)
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = noiseBuffer.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    place({ x: 0, y: 1, z: -1 }) // the browser gets its tables for sounds with a place now, not when the first monster comes
  }
  return ctx.resume()
}

export function score(mood, loud) { if (ctx && ctx.state === 'running') (music ||= new Music(ctx, out)).update(mood, loud) }

// The phone may silence the page (a call, the camera opening). Any touch brings it back.
export function wakeSound() {
  if (!ctx || ctx.state === 'running') return
  if (ctx.state === 'interrupted') ctx.suspend().catch(() => {}) // after a call some iPhones only wake up from a proper sleep
  ctx.resume().catch(() => {})
}

export function listen(body, dir) {
  if (!ctx) return
  Object.assign(ears, { x: body.x, y: body.y, z: body.z })
  const l = ctx.listener
  if (l.forwardX) {
    const t = ctx.currentTime
    l.positionX.setTargetAtTime(body.x, t, 0.02); l.positionY.setTargetAtTime(body.y, t, 0.02); l.positionZ.setTargetAtTime(body.z, t, 0.02)
    l.forwardX.setTargetAtTime(dir.x, t, 0.02); l.forwardY.setTargetAtTime(dir.y, t, 0.02); l.forwardZ.setTargetAtTime(dir.z, t, 0.02)
  } else { l.setPosition(body.x, body.y, body.z); l.setOrientation(dir.x, dir.y, dir.z, 0, 1, 0) }
}

export function dullness(k) { if (ctx) muffle.frequency.setTargetAtTime(k > 0 ? 700 : 18000, ctx.currentTime, 0.06) }

function place(at) {
  if (!at) return out
  const p = ctx.createPanner()
  p.panningModel = 'HRTF'
  p.refDistance = 1.2
  p.rolloffFactor = 0.8
  if (p.positionX) { p.positionX.value = at.x; p.positionY.value = at.y ?? 0.4; p.positionZ.value = at.z } else p.setPosition(at.x, at.y ?? 0.4, at.z)
  p.connect(out)
  setTimeout(() => p.disconnect(), 4000)
  return p
}

function shape(gain, t, volume, rise, length) {
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(volume, t + rise)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
}

function tone(to, { type = 'sine', from, end = from, length, volume, rise = 0.004, wait = 0, wobble = 0, rate = 30 }) {
  const t = ctx.currentTime + wait, o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(from, t)
  o.frequency.exponentialRampToValueAtTime(Math.max(end, 1), t + length)
  if (wobble) { const w = ctx.createOscillator(), a = ctx.createGain(); w.frequency.value = rate; a.gain.value = wobble; w.connect(a).connect(o.frequency); w.start(t); w.stop(t + length) }
  shape(g, t, volume, rise, length)
  o.connect(g).connect(to); o.start(t); o.stop(t + length + 0.02)
}

function hiss(to, { type = 'lowpass', from, end = from, q = 1, length, volume, rise = 0.004, wait = 0 }) {
  const t = ctx.currentTime + wait, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
  s.buffer = noiseBuffer; s.loop = true
  f.type = type; f.Q.value = q
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(end, t + length)
  shape(g, t, volume, rise, length)
  s.connect(f).connect(g).connect(to); s.start(t, Math.random()); s.stop(t + length + 0.02)
}

// A throat: a rough low voice through two narrow bands, like the resonances of a mouth.
let throat = 1 // smaller creatures sound higher
let soft = false // the gentle ones do not growl
export const setThroat = (kind) => { throat = kind?.throat || 1; soft = !!kind?.small }

// A small clear voice, half a hum and half a whistle. notes: [from, to, length, wait]
function coo(to, notes, volume, breath = 0.12) {
  const k = 0.75 + throat * 0.25 // big or small, it stays where the speaker of a phone can sing
  for (const [from, end, length, wait = 0] of notes) {
    tone(to, { type: 'triangle', from: from * k, end: end * k, length, volume, rise: 0.04, wait, wobble: 7, rate: 6.5 })
    tone(to, { from: from * k * 2, end: end * k * 2.02, length: length * 0.8, volume: volume * 0.3, rise: 0.05, wait })
    tone(to, { type: 'sawtooth', from: from * k * 0.5, end: end * k * 0.5, length: length * 0.9, volume: volume * 0.14, rise: 0.05, wait })
    if (breath) hiss(to, { type: 'bandpass', from: from * k * 2.4, end: end * k * 2.4, q: 2, length: length * 0.7, volume: volume * breath, rise: 0.03, wait })
  }
}

function voice(to, { pitch, end = pitch, length, volume, rough = 26, mouth = [420, 950], open = 1, rise = 0.05, wait = 0 }) {
  const t = ctx.currentTime + wait, mix = ctx.createGain()
  pitch *= throat; end *= throat; mouth = mouth.map((hz) => hz * Math.sqrt(throat))
  shape(mix, t, volume, rise, length)
  const growl = ctx.createOscillator(), depth = ctx.createGain(), am = ctx.createGain()
  growl.frequency.setValueAtTime(rough, t); growl.frequency.linearRampToValueAtTime(rough * 0.7, t + length)
  depth.gain.value = 0.45; am.gain.value = 0.55
  growl.connect(depth).connect(am.gain); growl.start(t); growl.stop(t + length)
  for (const [mult, level] of [[1, 0.6], [1.013, 0.5], [0.5, 0.6]]) {
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.type = 'sawtooth'; g.gain.value = level
    o.frequency.setValueAtTime(pitch * mult, t); o.frequency.exponentialRampToValueAtTime(end * mult, t + length)
    o.connect(g).connect(am); o.start(t); o.stop(t + length)
  }
  const air = ctx.createBufferSource(), ag = ctx.createGain()
  air.buffer = noiseBuffer; air.loop = true; ag.gain.value = 0.35
  air.connect(ag).connect(am); air.start(t, Math.random()); air.stop(t + length)
  for (const [i, hz] of mouth.entries()) {
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'; f.Q.value = 3.5
    f.frequency.setValueAtTime(hz * 0.75, t); f.frequency.linearRampToValueAtTime(hz * open, t + length * 0.4); f.frequency.linearRampToValueAtTime(hz * 0.7, t + length)
    const g = ctx.createGain(); g.gain.value = i ? 0.8 : 1.6
    am.connect(f).connect(g).connect(mix)
  }
  mix.connect(to)
}

const recipes = {
  shoot: (o) => { hiss(o, { type: 'bandpass', from: 2400, end: 500, q: 0.8, length: 0.13, volume: 0.32 }); tone(o, { type: 'triangle', from: 520, end: 120, length: 0.12, volume: 0.22 }) },
  strong: (o) => { hiss(o, { type: 'bandpass', from: 3600, end: 400, q: 0.7, length: 0.2, volume: 0.4 }); tone(o, { type: 'sawtooth', from: 760, end: 90, length: 0.2, volume: 0.22 }) },
  empty: (o) => tone(o, { type: 'square', from: 150, end: 110, length: 0.07, volume: 0.08 }),
  ready: (o) => { tone(o, { type: 'triangle', from: 900, end: 1300, length: 0.12, volume: 0.2 }); tone(o, { type: 'triangle', from: 1760, length: 0.2, volume: 0.1, wait: 0.07 }) },
  plate: (o) => { hiss(o, { type: 'bandpass', from: 1500, end: 900, q: 3, length: 0.09, volume: 0.9 }); tone(o, { type: 'triangle', from: 340, end: 170, length: 0.08, volume: 0.5 }) },
  body: (o) => { hiss(o, { from: 700, end: 180, length: 0.14, volume: 1 }); tone(o, { from: 160, end: 70, length: 0.12, volume: 0.6 }) },
  core: (o) => { tone(o, { type: 'triangle', from: 1250, end: 1900, length: 0.28, volume: 0.45 }); tone(o, { from: 2510, end: 3700, length: 0.2, volume: 0.2 }); hiss(o, { from: 900, end: 200, length: 0.12, volume: 0.7 }) },
  crack: (o) => { for (let i = 0; i < 6; i++) hiss(o, { type: 'bandpass', from: 700 + Math.random() * 1700, q: 2.5, length: 0.12 + Math.random() * 0.15, volume: 1.1, wait: i * 0.035 }); tone(o, { from: 120, end: 45, length: 0.5, volume: 0.9 }) },
  rockBreak: (o) => { for (let i = 0; i < 4; i++) hiss(o, { type: 'bandpass', from: 900 + Math.random() * 1500, q: 2, length: 0.12, volume: 0.9, wait: i * 0.03 }) },
  rockLand: (o) => { hiss(o, { from: 500, end: 120, length: 0.22, volume: 1 }); tone(o, { from: 95, end: 45, length: 0.2, volume: 0.8 }) },
  throw: (o) => { voice(o, { pitch: 130, end: 80, length: 0.3, volume: 1.4, mouth: [600, 1200] }); hiss(o, { type: 'bandpass', from: 500, end: 1400, length: 0.35, volume: 0.35 }) },
  growl: (o) => voice(o, { pitch: 62, end: 50, length: 1.1, volume: 1, rough: 24, mouth: [320, 760] }),
  snarl: (o) => voice(o, { pitch: 92, end: 120, length: 0.8, volume: 1.1, rough: 33, mouth: [480, 1150], open: 1.3 }),
  roar: (o) => { voice(o, { pitch: 105, end: 58, length: 1.6, volume: 1.7, rough: 29, mouth: [620, 1250], open: 1.5, rise: 0.12 }); hiss(o, { type: 'bandpass', from: 900, end: 300, length: 1.4, volume: 0.35, rise: 0.15 }) },
  pain: (o) => voice(o, { pitch: 210, end: 110, length: 0.35, volume: 1, rough: 41, mouth: [780, 1500], rise: 0.01 }),
  whimper: (o) => { voice(o, { pitch: 260, end: 190, length: 0.45, volume: 0.45, rough: 9, mouth: [700, 1600] }); voice(o, { pitch: 230, end: 150, length: 0.6, volume: 0.4, rough: 9, mouth: [650, 1500], wait: 0.55 }) },
  purr: (o) => voice(o, { pitch: 52, end: 48, length: 1.6, volume: 0.6, rough: 22, mouth: [240, 520], rise: 0.3 }),
  chirp: (o) => { voice(o, { pitch: 240, end: 360, length: 0.2, volume: 0.6, rough: 12, mouth: [900, 1900], rise: 0.02 }); voice(o, { pitch: 300, end: 420, length: 0.22, volume: 0.6, rough: 12, mouth: [1000, 2100], rise: 0.02, wait: 0.22 }) },
  munch: (o) => { for (let i = 0; i < 4; i++) hiss(o, { type: 'bandpass', from: 1700, end: 700, q: 1.5, length: 0.09, volume: 0.45, wait: i * 0.19 }) },
  locked: (o) => { tone(o, { type: 'square', from: 330, length: 0.09, volume: 0.16 }); tone(o, { type: 'square', from: 440, length: 0.12, volume: 0.18, wait: 0.11 }) },
  charge: (o) => { for (let i = 0; i < 5; i++) hiss(o, { from: 260, end: 70, length: 0.12, volume: 1.4, wait: i * 0.085 }); voice(o, { pitch: 120, end: 95, length: 0.55, volume: 1.1, rough: 36 }) },
  skid: (o) => hiss(o, { type: 'bandpass', from: 1200, end: 300, q: 0.8, length: 0.45, volume: 0.6 }),
  whoosh: (o) => hiss(o, { type: 'bandpass', from: 300, end: 1900, q: 1.2, length: 0.32, volume: 1.2, rise: 0.12 }),
  step: (o) => hiss(o, { from: 210, end: 80, length: 0.07, volume: 0.35 }),
  dig: (o) => { for (let i = 0; i < 9; i++) hiss(o, { from: 300 + Math.random() * 500, end: 110, length: 0.2, volume: 0.9, wait: i * 0.11 }); tone(o, { from: 55, end: 38, length: 1.1, volume: 0.9, rise: 0.2 }) },
  glare: (o) => { tone(o, { from: 300, end: 1900, length: 1.5, volume: 0.3, rise: 0.9 }); tone(o, { type: 'triangle', from: 452, end: 2850, length: 1.5, volume: 0.14, rise: 1.1, wobble: 30, rate: 17 }) },
  burst: (o) => { hiss(o, { type: 'highpass', from: 900, end: 5000, length: 0.6, volume: 0.6 }); tone(o, { from: 1900, end: 240, length: 0.5, volume: 0.4 }) },
  stomp: (o) => { tone(o, { from: 82, end: 30, length: 0.7, volume: 1.4 }); hiss(o, { from: 420, end: 60, length: 0.6, volume: 1.1 }); hiss(o, { type: 'bandpass', from: 1100, end: 420, q: 0.7, length: 0.3, volume: 0.6 }); tone(o, { type: 'triangle', from: 430, end: 150, length: 0.22, volume: 0.4 }) }, // the middle is all a phone's own speaker gives
  fade: (o) => hiss(o, { type: 'bandpass', from: 1500, end: 260, q: 2, length: 0.9, volume: 0.5, rise: 0.2 }),
  lance: (o) => { hiss(o, { type: 'bandpass', from: 5200, end: 240, q: 0.9, length: 0.42, volume: 0.6 }); tone(o, { type: 'sawtooth', from: 980, end: 60, length: 0.4, volume: 0.26 }); tone(o, { from: 120, end: 45, length: 0.35, volume: 0.6 }) },
  gathered: (o) => { tone(o, { type: 'triangle', from: 660, end: 990, length: 0.16, volume: 0.22 }); tone(o, { type: 'triangle', from: 1320, length: 0.3, volume: 0.12, wait: 0.08 }) },
  scatter: (o) => { for (let i = 0; i < 4; i++) hiss(o, { type: 'bandpass', from: 1900 + i * 420, end: 380, q: 1, length: 0.12, volume: 0.24, wait: i * 0.012 }); tone(o, { type: 'triangle', from: 300, end: 70, length: 0.16, volume: 0.3 }) },
  knot: (o) => { tone(o, { type: 'triangle', from: 392, end: 587, length: 0.22, volume: 0.24 }); tone(o, { type: 'triangle', from: 784, length: 0.35, volume: 0.12, wait: 0.14 }) },
  flap: (o) => hiss(o, { type: 'bandpass', from: 240, end: 620, q: 0.8, length: 0.34, volume: 0.45, rise: 0.12 }),
  slice: (o) => { hiss(o, { type: 'bandpass', from: 4200, end: 900, q: 2.2, length: 0.5, volume: 0.7, rise: 0.05 }); tone(o, { type: 'triangle', from: 1500, end: 420, length: 0.4, volume: 0.14, rise: 0.03 }) },
  swell: (o) => { tone(o, { from: 140, end: 62, length: 1.1, volume: 0.9, rise: 0.12, wobble: 9, rate: 6 }); hiss(o, { from: 700, end: 160, length: 1, volume: 0.7, rise: 0.2 }) },
  song: (o) => { for (const [f, w] of [[196, 0], [294, 0.12], [247, 0.5]]) tone(o, { type: 'triangle', from: f, end: f * 0.92, length: 1.3, volume: 0.24, rise: 0.25, wait: w, wobble: 4, rate: 4.5 }) },
  echo: (o) => { for (let i = 0; i < 4; i++) { tone(o, { type: 'triangle', from: 1100, end: 500, length: 0.4, volume: 0.42 * 0.62 ** i, wait: i * 0.16 }); hiss(o, { from: 800, end: 150, length: 0.3, volume: 0.9 * 0.6 ** i, wait: i * 0.16 }) } },
  wisp: (o) => { tone(o, { from: 740, end: 660, length: 1.5, volume: 0.3, rise: 0.18, wobble: 16, rate: 5.5 }); tone(o, { type: 'triangle', from: 1110, end: 980, length: 1.3, volume: 0.12, rise: 0.3, wobble: 22, rate: 6.5 }) },
  grind: (o) => { hiss(o, { type: 'bandpass', from: 760, end: 380, q: 1.8, length: 0.34, volume: 1.6, rise: 0.02 }); tone(o, { from: 74, end: 50, length: 0.3, volume: 0.8 }); hiss(o, { type: 'bandpass', from: 1500, end: 700, q: 1.4, length: 0.28, volume: 1.1, rise: 0.02 }) },
  tremble: (o) => { for (let i = 0; i < 7; i++) hiss(o, { type: 'bandpass', from: 380 + Math.random() * 900, end: 160, q: 1.8, length: 0.16, volume: 0.75, wait: i * 0.12 }); tone(o, { from: 46, end: 34, length: 1.1, volume: 0.9, rise: 0.1 }) },
  rustle: (o) => { for (let i = 0; i < 3; i++) hiss(o, { type: 'bandpass', from: 2100 + Math.random() * 900, q: 1.6, length: 0.07, volume: 0.4, wait: i * 0.09 + Math.random() * 0.05 }) },
  static: (o) => { for (let i = 0; i < 6; i++) hiss(o, { type: 'highpass', from: 2600 + Math.random() * 2600, length: 0.05, volume: 0.35, wait: i * 0.13 + Math.random() * 0.08 }); tone(o, { type: 'sawtooth', from: 58, end: 116, length: 1.1, volume: 0.22, rise: 0.7, wobble: 7, rate: 22 }) },
  thunder: (o) => { hiss(o, { type: 'highpass', from: 5200, end: 900, length: 0.16, volume: 1.1 }); hiss(o, { from: 2600, end: 70, length: 1.3, volume: 1.5, wait: 0.03 }); tone(o, { from: 74, end: 27, length: 1.4, volume: 1.5, wait: 0.04, wobble: 9, rate: 11 }) },
  zap: (o) => { hiss(o, { type: 'highpass', from: 4600, end: 1500, length: 0.14, volume: 0.6 }); tone(o, { type: 'sawtooth', from: 1500, end: 140, length: 0.16, volume: 0.24 }) },
  node0: (o) => tone(o, { type: 'triangle', from: 523, length: 0.35, volume: 0.24, rise: 0.01 }),
  node1: (o) => tone(o, { type: 'triangle', from: 659, length: 0.35, volume: 0.24, rise: 0.01 }),
  node2: (o) => tone(o, { type: 'triangle', from: 784, length: 0.35, volume: 0.24, rise: 0.01 }),
  node3: (o) => tone(o, { type: 'triangle', from: 988, length: 0.35, volume: 0.24, rise: 0.01 }),
  node4: (o) => tone(o, { type: 'triangle', from: 1175, length: 0.4, volume: 0.24, rise: 0.01 }),
  hurt: (o) => { hiss(o, { from: 900, end: 90, length: 0.3, volume: 0.9 }); tone(o, { type: 'sawtooth', from: 170, end: 48, length: 0.34, volume: 0.5 }) },
  dodge: (o) => hiss(o, { type: 'bandpass', from: 700, end: 2200, length: 0.18, volume: 0.35, rise: 0.05 }),
  read: (o) => { tone(o, { type: 'triangle', from: 196, end: 185, length: 1.1, volume: 0.3, wobble: 5, rate: 5 }); tone(o, { type: 'triangle', from: 277, end: 262, length: 1.1, volume: 0.24, wait: 0.07, wobble: 5, rate: 6 }); tone(o, { from: 1480, end: 740, length: 0.7, volume: 0.1, wait: 0.12 }) },
  perfect: (o) => { tone(o, { from: 620, end: 1240, length: 0.5, volume: 0.25 }); tone(o, { from: 930, end: 1860, length: 0.6, volume: 0.18, wait: 0.05 }) },
  thud: (o) => { tone(o, { from: 90, end: 36, length: 0.4, volume: 1.2 }); hiss(o, { from: 380, end: 80, length: 0.25, volume: 1 }); hiss(o, { type: 'bandpass', from: 900, end: 400, q: 0.8, length: 0.16, volume: 0.7 }); tone(o, { type: 'triangle', from: 430, end: 190, length: 0.16, volume: 0.45 }) },
  beat: (o) => { tone(o, { from: 72, end: 42, length: 0.2, volume: 1.1 }); tone(o, { from: 62, end: 38, length: 0.22, volume: 0.8, wait: 0.2 }); for (const [wait, volume] of [[0, 0.42], [0.2, 0.3]]) tone(o, { type: 'triangle', from: 440, end: 330, length: 0.13, volume, wait }) },
  bond: (o) => [392, 494, 587, 784].forEach((f, i) => tone(o, { type: 'triangle', from: f, length: 0.9, volume: 0.2, wait: i * 0.12, rise: 0.02 })),
  lost: (o) => [330, 277, 220].forEach((f, i) => tone(o, { type: 'triangle', from: f, end: f * 0.97, length: 0.7, volume: 0.2, wait: i * 0.2, rise: 0.02 })),
  tap: (o) => tone(o, { from: 520, end: 700, length: 0.06, volume: 0.12 }),
}

const gentle = {
  growl: (o) => coo(o, [[400, 320, 0.34], [360, 300, 0.42, 0.36]], 0.32),
  snarl: (o) => coo(o, [[430, 640, 0.2], [540, 800, 0.28, 0.19]], 0.42),
  roar: (o) => coo(o, [[460, 940, 0.34], [940, 600, 0.8, 0.31]], 0.6, 0.25),
  pain: (o) => coo(o, [[980, 500, 0.3]], 0.6),
  whimper: (o) => coo(o, [[640, 440, 0.4], [560, 360, 0.55, 0.5]], 0.2),
  purr: (o) => coo(o, [[300, 340, 0.55], [330, 300, 0.75, 0.5]], 0.14, 0.3),
  chirp: (o) => coo(o, [[700, 1080, 0.14], [900, 1380, 0.17, 0.17]], 0.34),
  throw: (o) => { coo(o, [[520, 800, 0.2]], 0.55); hiss(o, { type: 'bandpass', from: 500, end: 1400, length: 0.35, volume: 0.35 }) },
  charge: (o) => { for (let i = 0; i < 6; i++) hiss(o, { from: 420, end: 120, length: 0.08, volume: 0.9, wait: i * 0.07 }); coo(o, [[500, 740, 0.45]], 0.42) },
}
export const gentleNames = Object.keys(gentle)

const lastAt = {}
export function play(name, at, by) { // by: whose voice, if not that of the one set before
  if (by) { const was = [throat, soft]; setThroat(by); play(name, at); [throat, soft] = was; return }
  if (!ctx || ctx.state !== 'running' || !recipes[name]) return
  const t = ctx.currentTime
  if (t - (lastAt[name] ?? -1) < 0.03) return
  lastAt[name] = t
  ;(soft && gentle[name] || recipes[name])(place(at))
}
export const soundNames = Object.keys(recipes)
export const soundState = () => (ctx ? ctx.state : 'none')
