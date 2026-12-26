// All sounds are made on the spot; there are no audio files.
let ctx = null

export function unlockSound() {
  ctx = ctx || new (window.AudioContext || window.webkitAudioContext)()
  return ctx.resume()
}

function tone(type, from, to, length, volume) {
  const t = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, t)
  osc.frequency.exponentialRampToValueAtTime(to, t + length)
  gain.gain.setValueAtTime(volume, t)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
  osc.connect(gain).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + length)
}

function noise(length, volume, cutoff) {
  const t = ctx.currentTime
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const src = ctx.createBufferSource()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  src.buffer = buffer
  filter.type = 'lowpass'
  filter.frequency.value = cutoff
  gain.gain.setValueAtTime(volume, t)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
  src.connect(filter).connect(gain).connect(ctx.destination)
  src.start(t)
}

const recipes = {
  shoot: () => { noise(0.12, 0.35, 2600); tone('square', 420, 90, 0.1, 0.12) },
  shield: () => { tone('triangle', 1900, 1500, 0.25, 0.3); tone('sine', 2870, 2700, 0.18, 0.15) },
  body: () => { noise(0.1, 0.4, 500) },
  core: () => { tone('sawtooth', 300, 1200, 0.18, 0.2); tone('sine', 1300, 1900, 0.3, 0.3) },
  place: () => { tone('sine', 220, 440, 0.2, 0.3); noise(0.15, 0.3, 700) },
  done: () => { tone('sine', 660, 990, 0.3, 0.3) },
}

export function play(name) {
  if (ctx && ctx.state === 'running') recipes[name]()
}
