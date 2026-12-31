// Moves a four-legged creature from what the rules say it is doing. No recorded clips:
// every pose is a set of numbers that glide towards their targets, so any act can cut into any other.
import { clamp, smooth, wrap, angleTo, lerp } from '../game/math.js'

const REST = {
  drop: 0, slide: 0, lift: 0, pitch: 0, roll: 0, twist: 0, headX: 0, headY: 0, headZ: 0, jaw: 0,
  tailX: 0, tailY: 0, front: 0, scrape: 0, kick: 0, gallop: 0, limp: 0, curl: 0, shiver: 0,
}
const LOOKS = new Set(['idle', 'sit', 'happy', 'stroked'])
const LEGS = { FL: [0, 1], FR: [Math.PI, 1], BL: [Math.PI, -1], BR: [0, -1] } // trot: diagonal pairs together

export class Motion {
  constructor(rig, size = {}) {
    this.rig = rig
    this.leg = size.leg || 0.3
    this.now = { ...REST }
    this.stride = 0
    this.time = Math.random() * 10
    this.flinch = 0
    this.breath = 1
  }

  hit(strength = 1) { this.flinch = Math.min(1.5, this.flinch + strength) }

  // act, phase, t (seconds in), length, speed, yaw; look = point it watches
  update(dt, s, look) {
    this.time += dt
    const time = this.time
    const k = s.length ? clamp(s.t / s.length, 0, 1) : 0
    const p = { ...REST }, d = s.data || {}
    let quick = 9
    this.breath = 1

    if (look) {
      p.headY = clamp(wrap(angleTo(s, look) - s.yaw), -1, 1)
      p.headX = -0.1
    }
    switch (s.act + (s.phase ? ':' + s.phase : '')) {
      case 'appear': {
        p.lift = -(1 - smooth(k / 0.7)) * 0.85
        p.pitch = -0.35 * (1 - smooth((k - 0.35) / 0.4))
        p.roll = k > 0.75 ? Math.sin(time * 34) * 0.09 : 0 // shakes the dust off
        p.headZ = k > 0.75 ? Math.sin(time * 34 + 1) * 0.3 : 0
        quick = 30
        break
      }
      case 'charge:aim': p.drop = 0.05; p.headX = 0.35; p.scrape = 1; p.tailX = 0.5; this.breath = 2.4; break
      case 'charge:warn': p.drop = 0.1; p.pitch = 0.12; p.headX = 0.55; p.headY = 0; p.slide = -0.1 * smooth(k * 2); p.tailX = 0.8; p.shiver = 0.4 + k * 0.6; this.breath = 3.2; break
      case 'charge:run': p.gallop = 1; p.headX = 0.5; p.headY = 0; p.tailX = 0.6; quick = 22; break
      case 'charge:open': // digs its feet in, then shakes its head
        p.pitch = 0.25 * (1 - smooth(k / 0.25)); p.drop = 0.07 * (1 - k); p.headX = 0.3; p.headY = Math.sin(time * 9) * 0.45 * (1 - k); p.headZ = Math.cos(time * 9) * 0.25 * (1 - k); this.breath = 3; break
      case 'creep:warn': p.drop = 0.08 * smooth(k * 2); p.headX = 0.25; p.headY = 0; p.tailX = 0.4; this.breath = 0.8; quick = 5; break // settles, and is a statue
      case 'creep:run': p.drop = 0.075; p.headX = 0.18; p.tailX = 0.2; p.jaw = 0.12; quick = 14; break
      case 'creep:swipe': { const strike = s.t < 0.2; p.pitch = strike ? -0.45 : 0.1; p.slide = strike ? 0.14 : 0; p.headX = strike ? 0.35 : 0.2; p.jaw = strike ? 0.7 : 0.2; quick = strike ? 30 : 8; break }
      case 'creep:open': p.drop = 0.05; p.headX = 0.45; p.headY = Math.sin(time * 3) * 0.2; p.jaw = 0.3; this.breath = 3; break
      case 'still:warn': { const strike = s.t < 0.22; p.front = strike ? 0.1 : 0.03; p.pitch = strike ? 0.18 : 0.04; p.drop = 0.05; p.headX = 0.6; p.headY = 0; p.tailX = 0.5; quick = strike ? 26 : 8; this.breath = 1.6; break } // brings its paws down, head bowed, eyes shut
      case 'still:notice': case 'still:blink': p.headX = 0.45; p.headY = 0; p.drop = 0.03; quick = 12; break
      case 'still:stare': p.pitch = -0.16 * smooth(k * 6); p.headX = -0.05; p.tailX = 0.7; p.shiver = 0.25; this.breath = 0.5; quick = 16; break
      case 'still:open': p.drop = 0.05; p.headX = 0.4; p.headY = Math.sin(time * 8) * 0.4 * (1 - k); p.headZ = Math.cos(time * 8) * 0.22 * (1 - k); this.breath = 3; break
      case 'mend:warn': p.drop = 0.14 * smooth(k * 3); p.front = 0.05; p.headX = 0.7; p.headY = 0.4; p.tailX = 0.9; p.shiver = k * 0.8; this.breath = 2.6; break
      case 'sweep:warn': {
        const strike = s.t > s.length - 0.26
        p.drop = 0.07; p.front = 0.1; p.twist = strike ? -0.55 : 0.5 * smooth(k * 1.4)
        p.tailY = strike ? -1.1 : 1.1 * smooth(k * 1.4); p.tailX = 0.5
        p.headY = strike ? -0.4 : 0.8; quick = strike ? 26 : 8; this.breath = 2
        break
      }
      case 'sweep:open': p.tailY = -0.9 * (1 - k); p.twist = -0.3 * (1 - k); p.headY = -0.7; break
      case 'rocks:warn': p.pitch = -0.3 * smooth(k * 1.3); p.headX = -0.6 * smooth(k * 1.3); p.jaw = 0.5 * k; p.slide = -0.05; this.breath = 2.5; break
      case 'rocks:throw': {
        const snap = s.t < 0.16
        p.pitch = snap ? 0.12 : -0.22; p.headX = snap ? 0.4 : -0.45; p.jaw = snap ? 0.75 : 0.3; quick = snap ? 32 : 9
        break
      }
      case 'rocks:open': p.drop = 0.04; p.headX = 0.35; p.jaw = 0.3; this.breath = 3; break
      case 'flash:warn': p.pitch = -0.12 * smooth(k * 2); p.drop = 0.03; p.headX = -0.45; p.headY = 0; p.shiver = k; p.tailX = 0.6; this.breath = 2 + k * 3; break
      case 'flash:open': p.pitch = -0.12; p.headX = -0.4; p.headY = 0.7 * (1 - k); p.headZ = Math.sin(time * 5) * 0.25 * (1 - k); this.breath = 3; break // dazzled by itself, chest still bare
      case 'wave:warn': p.pitch = -0.6 * smooth(k * 1.5); p.lift = -0.2 * smooth(k * 1.5); p.curl = 0.3; p.headX = -0.3; p.tailX = 0.8; quick = 12; break
      case 'wave:run': { // comes down with all its weight
        const hit = s.t < 0.3
        p.pitch = hit ? 0.2 : 0; p.drop = hit ? 0.12 : 0.04; p.headX = hit ? 0.5 : 0.2; quick = hit ? 34 : 6
        break
      }
      case 'wave:open': p.pitch = -0.1; p.headX = -0.45; p.headY = -0.6 * (1 - k); p.jaw = 0.3; this.breath = 3; break
      case 'hush:warn': p.drop = 0.11; p.headX = 0.3; p.tailX = -0.4; quick = 5; break
      case 'hush:listen': p.drop = 0.12; p.headX = 0.1 + Math.sin(time * 1.6) * 0.12; p.headZ = Math.sin(time * 1.1) * 0.3; p.tailX = -0.3; quick = 5; break
      case 'hush:open': p.pitch = -0.16; p.headX = -0.35; p.headY = Math.sin(time * 2.2) * 0.8; p.headZ = 0.15; quick = 7; break // stretches up and looks for the player
      case 'storm:notice': case 'storm:warn': case 'storm:back': { // rears its horn to the sky, and throws it down at the end
        const strike = s.t > s.length - 0.16
        p.pitch = strike ? 0.16 : -0.34 * smooth(k * 1.6); p.headX = strike ? 0.55 : -0.5 * smooth(k * 1.6); p.headY = 0; p.shiver = strike ? 0 : k; p.tailX = 0.8; p.jaw = 0.35 * k; quick = strike ? 34 : 7; this.breath = 2 + k * 2
        break
      }
      case 'storm:open': p.pitch = 0.1; p.front = 0.08; p.headX = 0.45; p.headY = Math.sin(time * 2.4) * 0.2; p.tailX = -0.3; this.breath = 3; break // spent, its horn hangs low
      case 'trace:warn': p.headX = -0.15 + Math.sin(s.t * 9) * 0.25; p.headY = Math.sin(s.t * 6.5) * 0.7; p.scrape = 0.6; p.tailX = 0.5; quick = 12; break // draws with its antlers
      case 'trace:run': p.drop = 0.03; p.headX = 0.05; p.headY = 0; p.shiver = k * 0.7; p.tailX = 0.6; this.breath = 2 + k * 2; break
      case 'swell:warn': { // draws the wave up out of the floor with its head, high or low
        const high = d.rings?.[0].high
        p.pitch = (high ? -0.4 : 0.1) * smooth(k * 1.6); p.headX = (high ? -0.5 : 0.65) * smooth(k * 1.6); p.headY = 0; p.front = high ? 0 : 0.08; p.tailX = high ? 0.9 : -0.3; p.shiver = k; this.breath = 2 + k * 2; break
      }
      case 'swell:run': { const next = d.rings?.find((r) => !r.sent); p.headX = next ? (next.high ? -0.45 : 0.6) : 0.1; p.pitch = next ? (next.high ? -0.35 : 0.08) : 0; p.jaw = 0.4; quick = 12; break }
      case 'swell:open': case 'trace:open': p.drop = 0.04; p.headX = 0.4; p.headY = Math.sin(time * 3) * 0.35; p.jaw = 0.3; p.tailX = -0.2; this.breath = 3; break
      case 'sing': p.pitch = -0.22 * smooth(k * 2); p.headX = -0.6; p.headY = 0; p.jaw = 0.65; p.tailX = 0.5; p.shiver = 0.4; this.breath = 3; break
      case 'hop': p.lift = Math.sin(k * Math.PI) * 0.22; p.pitch = -0.2 * Math.cos(k * Math.PI); quick = 20; break
      case 'stagger': p.front = 0.13; p.pitch = 0.2; p.headX = 0.6; p.headY = Math.sin(time * 5) * 0.35; p.headZ = Math.cos(time * 5) * 0.3; p.tailX = -0.5; p.roll = Math.sin(time * 3.3) * 0.07; p.jaw = 0.25; this.breath = 3
        if (s.data?.toss) { p.front = 0; p.pitch = -0.5; p.headX = -0.35; p.jaw = 0.6; p.tailX = 0.4; p.kick = (s.y || 0) > 0.05 ? 1 : 0; quick = 9 } // hangs in the air, its chest to the player
        break
      case 'down': p.drop = 0.19; p.roll = 0.1; p.headX = 0.55; p.tailX = -0.6; p.headY *= 0.4; p.limp = 1; this.breath = 1.6; quick = 4; break
      case 'sit': p.pitch = -0.38; p.drop = 0.13; p.curl = 1; p.headX = 0.25; p.tailY = Math.sin(time * 6) * 0.35; quick = 6; break
      case 'happy': p.headX = -0.25; p.headZ = Math.sin(time * 7) * 0.2; p.tailX = 0.3; p.tailY = Math.sin(time * 13) * 0.8; p.lift = Math.abs(Math.sin(time * 6.5)) * 0.05; p.jaw = 0.25; this.breath = 2; break
      case 'stroked': p.headX = -0.3 + Math.sin(time * 2) * 0.05; p.headZ = 0.35; p.drop = 0.03; p.tailY = Math.sin(time * 5) * 0.4; p.headY *= 0.3; quick = 5; break
      case 'eat': { const dip = s.t < 0.6; p.headY = 0; quick = 14; if (dip) { p.front = 0.34; p.pitch = 0.34; p.headX = 1.05; p.jaw = 0.5 } else { p.pitch = -0.04; p.headX = -0.04 + Math.sin(time * 15) * 0.05; p.jaw = 0.22 + Math.sin(time * 15) * 0.2 } p.tailY = Math.sin(time * 9) * 0.5; break } // a bite, then it looks up and chews
      case 'sleep': p.drop = 0.2; p.headX = 0.6; p.headY = 0.7; p.tailY = 1; p.limp = 1; this.breath = 0.6; quick = 2.5; break
      case 'dig': p.pitch = 0.4; p.headX = 0.4; p.lift = -smooth((k - 0.3) / 0.7) * 0.95; p.scrape = 1; quick = 16; break
      case 'taunt': p.drop = 0.03; p.headX = -0.35; p.jaw = 0.4 + Math.sin(time * 16) * 0.3; p.tailX = 0.7; p.tailY = Math.sin(time * 12) * 0.4; this.breath = 3; break
      case 'slam': p.gallop = 1; p.headX = 0.5; quick = 20; break
      case 'leap': p.pitch = -0.35 + k * 0.7; p.headX = 0.3; p.kick = 0.4; p.tailX = 0.7; p.jaw = 0.4; quick = 18; break
      case 'rear': p.pitch = -0.55 * smooth(k * 2.4); p.lift = -0.1 * smooth(k * 2.4); p.headX = -0.45; p.kick = 0.5; p.tailX = 0.9; p.jaw = 0.4; quick = 20; break
      case 'gaze': p.pitch = -0.14; p.headX = 0; p.tailX = 0.8; p.shiver = 0.4; quick = 16; break
    }

    if (s.fond && look && LOOKS.has(s.act)) p.headX -= clamp(Math.atan2((look.y ?? 1) - (s.y || 0) - 0.5, Math.max(0.4, Math.hypot(look.x - s.x, look.z - s.z))) * 0.62, 0, 0.62) // up to the face of whoever stands before it
    if (s.lean) { p.roll += s.lean * 0.4; p.headZ += s.lean * 0.45 } // copies how the player holds the phone
    const n = this.now
    const glide = 1 - Math.exp(-quick * dt)
    for (const key in p) n[key] = lerp(n[key], p[key], glide)
    this.flinch = Math.max(0, this.flinch - dt * 4)
    this.pose(n, s.speed || 0, dt)
  }

  pose(n, speed, dt) {
    const { rig, time } = this
    const gallop = n.gallop
    this.stride += dt * (gallop > 0.5 ? 21 : speed * 13)
    const walk = clamp(speed / 0.8, 0, 1) * (1 - gallop)
    const chest = Math.sin(time * 2.1 * this.breath) * 0.5 + 0.5
    const shiver = Math.sin(time * 70) * 0.006 * n.shiver
    const bound = Math.sin(this.stride) * 0.2 * gallop
    const bob = Math.abs(Math.sin(this.stride)) * 0.018 * walk
    const drop = n.drop + n.limp * 0.05

    rig.move('hips', shiver, n.lift - drop + bob + (gallop ? Math.abs(Math.cos(this.stride)) * 0.06 * gallop : 0), n.slide - this.flinch * 0.03)
    rig.turn('hips', n.pitch + bound + n.curl * 0.05, n.twist, n.roll + Math.sin(this.stride) * 0.035 * walk)
    rig.turn('spine', chest * 0.02 - bound * 0.8 + n.curl * 0.05, -n.twist * 0.3 + Math.sin(this.stride) * 0.04 * walk, 0)
    rig.turn('chest', -chest * 0.03 - bound * 0.5 + this.flinch * 0.06, -n.twist * 0.3, 0)
    // The neck takes a third of the turn, so the head does not swivel like an owl's.
    rig.turn('neck', n.headX * 0.45 - n.pitch * 0.5 - this.flinch * 0.12, n.headY * 0.4, n.headZ * 0.3)
    rig.turn('head', n.headX * 0.55 - n.pitch * 0.4 + Math.sin(time * 1.3) * 0.02, n.headY * 0.55, n.headZ * 0.7)
    rig.turn('jaw', n.jaw * 0.7, 0, 0)
    const wag = Math.sin(time * 1.7) * 0.09
    rig.turn('tail1', -n.tailX * 0.5 + n.pitch * 0.5, n.tailY * 0.45 + wag, 0)
    rig.turn('tail2', -n.tailX * 0.3, n.tailY * 0.5 + wag * 1.4, 0)
    rig.turn('tail3', -n.tailX * 0.2, n.tailY * 0.55 + wag * 1.8, 0)

    for (const [leg, [phase, end]] of Object.entries(LEGS)) {
      const isFront = end > 0
      // Bend the leg as far as the body has come down, so the foot stays on the floor.
      const lean = Math.sin(n.pitch) * 0.3 * end // nose down: front legs bend, hind legs stretch
      const down = clamp(drop + (isFront ? n.front + lean : lean + n.curl * 0.14), 0, this.leg * 0.72)
      const bend = Math.acos(1 - down / this.leg)
      const swing = Math.sin(this.stride + phase)
      const lift = Math.max(0, Math.cos(this.stride + phase))
      const run = Math.sin(this.stride + (isFront ? 0 : 2.2) + (leg[1] === 'L' ? 0.35 : 0))
      const paw = leg === 'FL' ? n.scrape : 0, kick = n.kick * Math.sin(time * 11 + phase)
      const scrape = Math.sin(time * 9)
      const upper = -swing * 0.38 * walk - run * 0.75 * gallop + paw * scrape * 0.4 + kick * 0.35 + n.kick * (isFront ? -0.3 : 0.3)
      const lower = lift * 0.7 * walk + Math.max(0, -run) * 0.9 * gallop + paw * Math.max(0, -scrape) * 0.6 + n.kick * (0.45 + kick * 0.3)
      if (isFront) {
        rig.turn(leg + '1', upper + bend - n.pitch, 0, 0)
        rig.turn(leg + '2', -bend * 2 + lower, 0, 0)
        rig.turn(leg + '3', bend - lower * 0.5, 0, 0)
      } else {
        rig.turn(leg + '1', upper - bend - n.pitch, 0, 0)
        rig.turn(leg + '2', bend * 2 + lower, 0, 0)
        rig.turn(leg + '3', -bend - lower * 0.6, 0, 0)
      }
    }
  }
}
