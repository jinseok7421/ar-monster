// Moves a creature that swims through the air with four flippers. Like Motion: every pose is a set of numbers that
// glide towards their targets. Heights are in metres of the grown body, seen from where it usually hangs.
import { angleTo, clamp, lerp, smooth, wrap } from '../game/math.js'

const REST = {
  lift: 0, slide: 0, pitch: 0, roll: 0, twist: 0, headX: 0, headY: 0, headZ: 0, jaw: 0, tailX: 0, tailY: 0,
  beat: 0.42, rate: 2.6, // how far and how fast the flippers beat
  up: 0.05, back: 0, limp: 0, shiver: 0, // flippers raised, laid back along the body, hanging
}

const LOOKS = new Set(['stand', 'sit', 'down', 'stroked', 'happy', undefined])

// Heads that were made looking to one side: how far (in radians) they have to turn to look straight ahead.
export const AIM = { aginuri: 0.13, sangun: 0.12, 'sangun+': 0.08, igeul: 0.12, 'igeul+': 0.24, janbyeol: -0.25, gru: -0.25, moru: -0.2, moraemi: 0.2, irang: -0.1, isul: 0.1, chorong: 0.1 }

export class Swim {
  constructor(rig, { mid = 1.2, raised = 0, stiff = 1, foot, hops = false, arms = 1, small = false, aim = 0 } = {}) {
    this.aim = aim // a head that was made looking to one side is turned back by this much
    this.small = small // a big head on a small body: it falls back, not onto the weak spot of the breast
    this.rig = rig
    this.arms = arms // below 1: arms that hold something, and move with dignity
    this.stiff = stiff // below 1: there are no wings, only something at the sides that hardly moves
    this.raised = raised // wings that were made spread upwards already
    this.mid = mid
    this.floor = foot === undefined ? 0.17 - mid : 0.01 - foot // how far down it lies on the floor
    this.foot = foot
    this.hops = hops // on two short legs, which do not step: bounce.js moves it along
    this.now = { ...REST }
    this.time = Math.random() * 10
    this.stroke = Math.random() * 6
    this.flinch = 0
  }

  hit(strength = 1) { this.flinch = Math.min(1.5, this.flinch + strength) }

  update(dt, s, look) {
    this.time += dt
    const time = this.time, k = s.length ? clamp(s.t / s.length, 0, 1) : 0, p = { ...REST }, { floor } = this // lying on the floor
    let quick = 7
    if (look) {
      p.headY = clamp(wrap(angleTo(s, look) - s.yaw), -0.9, 0.9)
      p.headX = -0.05
    }
    const go = clamp((s.speed || 0) / 1.2, 0, 1)
    p.beat += go * 0.2; p.rate += go * 3.5; p.pitch = go * 0.12
    const d = s.data || {}
    switch (s.act + (s.phase ? ':' + s.phase : '')) {
      case 'appear': p.lift = -(1 - smooth(k / 0.75)) * (this.mid + 0.55); p.pitch = -0.5 * (1 - smooth((k - 0.3) / 0.5)); p.beat = 0.7; p.rate = 7; quick = 30; break // comes up through the circle as if out of water
      case 'dig': p.pitch = 0.75 * smooth(k * 2); p.lift = -smooth((k - 0.15) / 0.8) * (this.mid + 0.6); p.beat = 0.6; p.rate = 8; quick = 14; break
      case 'blade:warn': p.roll = -(d.slant || 0) * 0.9 * smooth(k * 2.2); p.up = 0.75 * smooth(k * 1.6); p.beat = 0.06; p.headX = -0.2; p.jaw = 0.3; p.shiver = k; quick = 9; break
      case 'blade:fly': p.roll = -(d.slant || 0) * 0.9; p.up = -0.75; p.beat = 0; p.slide = 0.08; p.headX = 0.2; quick = 26; break
      case 'dive:rise': p.beat = 0.75; p.rate = 9; p.headX = 0.35; break
      case 'dive:warn': p.up = 0.35 + k * 0.4; p.beat = 0.12; p.rate = 5; p.headX = 0.55; p.shiver = k; p.tailX = 0.5; break
      case 'dive:fall': p.back = 1; p.beat = 0; p.up = -0.1; p.headX = -0.3; quick = 24; break
      case 'swell:warn': { const high = d.rings?.[0].high; p.up = (high ? 0.95 : -0.75) * smooth(k * 1.6); p.lift = (high ? 0.1 : -0.12) * smooth(k * 1.6); p.beat = 0.05; p.headX = high ? -0.4 : 0.35; p.shiver = k; break }
      case 'swell:run': { const next = d.rings?.find((r) => !r.sent); p.up = next ? (next.high ? 0.9 : -0.7) : 0; p.beat = next ? 0.05 : 0.4; quick = 12; break }
      case 'blade:open': case 'swell:open': case 'dive:open': p.beat = 0.3; p.rate = 4; p.headY = Math.sin(time * 3) * 0.4; p.headX = -0.2; p.up = 0.15; p.jaw = 0.25; break
      case 'stagger': p.limp = 1; p.beat = 0.12; p.rate = 11; p.headX = this.small ? -0.3 : 0.3; p.headY = Math.sin(time * 5) * 0.4; p.headZ = Math.cos(time * 5) * 0.3; p.roll = Math.sin(time * 3.1) * 0.16; p.jaw = 0.3; break
      case 'hop': p.pitch = -0.3 * Math.cos(k * Math.PI); p.lift = Math.sin(k * Math.PI) * 0.18; p.beat = 0.7; p.rate = 10; quick = 18; break
      case 'down': p.lift = floor; p.limp = 1; p.beat = 0.05; p.rate = 1.5; p.headX = this.small ? -0.16 : 0.3; p.headY *= this.small ? 0.9 : 0.4; p.headZ = this.small ? 0.2 : 0; p.roll = this.small ? 0.04 : 0.1; quick = 3.2; break
      case 'sit': p.lift = -0.3 * this.mid; p.beat = 0.16; p.rate = 1.7; p.back = 0.35; p.headX = 0.1; quick = 4; break
      case 'happy': p.roll = Math.sin(time * 3.4) * 0.35; p.lift = Math.sin(time * 6) * 0.06; p.beat = 0.65; p.rate = 7; p.headZ = Math.sin(time * 5) * 0.25; p.jaw = 0.25; break
      case 'stroked': p.lift = -0.25 * this.mid; p.headX = -0.25; p.headZ = 0.35; p.headY *= 0.3; p.beat = 0.12; p.rate = 1.6; p.back = 0.25; quick = 4; break
      case 'eat': { const dip = s.t < 0.6 ? 1 : 0; p.lift = floor + 0.14 * dip; p.pitch = 0.2 * dip; p.headX = dip ? 0.3 : -0.06 + Math.sin(time * 15) * 0.05; p.headY = 0; p.headZ = dip ? 0 : Math.sin(time * 5) * 0.08; p.jaw = 0.25 + Math.sin(time * 17) * 0.25; p.beat = 0.12; quick = 9; break } // one bite, then it chews with its face up
      case 'sleep': p.lift = floor; p.back = 0.7; p.beat = 0.02; p.rate = 0.8; p.headX = 0.3; quick = 1.8; break
      case 'taunt': p.headX = -0.3; p.jaw = 0.5; p.beat = 0.75; p.rate = 8; p.pitch = -0.3; break
      case 'sing': p.pitch = -0.55 * smooth(k * 2); p.headX = -0.35; p.jaw = 0.6; p.up = 0.7; p.beat = 0.1; p.shiver = 0.5; break
      case 'charge:warn': p.lift = -0.35 * this.mid; p.pitch = 0.25; p.back = 0.6; p.beat = 0.1; quick = 12; break // gathers itself, low
      case 'charge:aim': p.lift = -0.25 * this.mid; p.back = 0.35; p.beat = 0.2; p.rate = 6; p.headX = 0.2; p.shiver = 0.3; break
      case 'charge:feint': p.back = -0.4 * (1 - k); p.pitch = -0.3 * (1 - k); p.beat = 0.5; p.rate = 8; p.headY = Math.sin(time * 10) * 0.35; break // stops short, all innocence
      case 'charge:run': if (d?.spot) { p.back = 0.5; p.pitch = 0.3 - 0.6 * k; p.beat = 0.6; p.rate = 10; quick = 18; break }
        p.lift = -0.32 * this.mid; p.back = 1.1; p.beat = 0.08; p.pitch = 0.18; p.headX = -0.15; p.headY = 0; p.tailX = 0.3; quick = 22; break
      case 'charge:open': p.lift = -0.2 * this.mid; p.back = -0.3; p.beat = 0.5; p.rate = 9; p.pitch = -0.35 * (1 - k); p.headY = Math.sin(time * 9) * 0.45 * (1 - k); break
      case 'rocks:warn': p.pitch = -0.4 * smooth(k * 1.3); p.headX = -0.4 * smooth(k * 1.3); p.jaw = 0.5 * k; p.up = 0.45; p.beat = 0.12; p.shiver = k * 0.6; break
      case 'rocks:throw': { const snap = s.t < 0.16; p.pitch = snap ? 0.25 : -0.3; p.headX = snap ? 0.4 : -0.35; p.jaw = snap ? 0.75 : 0.3; p.up = snap ? -0.5 : 0.4; quick = snap ? 32 : 9; break }
      case 'flash:warn': p.pitch = -0.35 * smooth(k * 2); p.up = 0.9 * smooth(k * 1.6); p.beat = 0.04; p.headX = -0.35; p.headY = 0; p.shiver = k; quick = 9; break // spreads itself wide, its belly to the player
      case 'wave:warn': p.lift = 0.22 * smooth(k * 1.4); p.up = 0.95 * smooth(k * 1.4); p.beat = 0.04; p.pitch = -0.3 * smooth(k * 1.4); p.shiver = k * 0.5; quick = 10; break
      case 'wave:run': { const hit = s.t < 0.3; p.lift = hit ? -0.4 * this.mid : -0.2 * this.mid; p.up = hit ? -0.8 : 0; p.pitch = hit ? 0.2 : 0; p.beat = hit ? 0 : 0.4; quick = hit ? 30 : 6; break } // beats down on the floor
      case 'hush:warn': case 'hush:listen': p.lift = -0.25 * this.mid; p.beat = 0.1; p.rate = 1.6; p.back = 0.4; p.headX = 0.1; p.headZ = Math.sin(time * 1.1) * 0.3; quick = 5; break
      case 'still:warn': { const strike = s.t < 0.22; p.lift = (strike ? -0.35 : -0.15) * this.mid; p.up = strike ? -0.7 : 0.1; p.beat = 0.08; p.headX = 0.45; p.headY = 0; p.pitch = strike ? 0.2 : 0.08; quick = strike ? 26 : 8; break }
      case 'still:notice': case 'still:blink': p.beat = 0.1; p.headX = 0.4; p.headY = 0; quick = 12; break
      case 'still:stare': p.up = 0.6; p.beat = 0.03; p.pitch = -0.2 * smooth(k * 6); p.headX = -0.05; p.shiver = 0.25; quick = 16; break
      case 'creep:warn': p.back = 0.6; p.beat = 0; p.headX = 0.2; p.headY = 0; quick = 5; break
      case 'creep:run': p.lift = -0.15 * this.mid; p.back = 0.5; p.beat = 0; p.headX = 0.1; p.jaw = 0.15; quick = 14; break
      case 'creep:swipe': { const strike = s.t < 0.2; p.pitch = strike ? 0.35 : -0.1; p.slide = strike ? 0.16 : 0; p.back = strike ? -0.5 : 0.1; p.jaw = strike ? 0.7 : 0.2; quick = strike ? 30 : 8; break }
      case 'storm:notice': case 'storm:warn': case 'storm:back': { const strike = s.t > s.length - 0.16; p.pitch = strike ? 0.25 : -0.5 * smooth(k * 1.6); p.up = strike ? -0.7 : 0.9 * smooth(k * 1.6); p.beat = 0.05; p.headX = strike ? 0.4 : -0.45 * smooth(k * 1.6); p.headY = 0; p.jaw = 0.4 * k; p.shiver = strike ? 0 : k; quick = strike ? 34 : 7; break }
      case 'trace:warn': p.headX = Math.sin(s.t * 9) * 0.25; p.headY = Math.sin(s.t * 6.5) * 0.6; p.roll = Math.sin(s.t * 6.5) * 0.25; p.beat = 0.5; p.rate = 6; quick = 12; break
      case 'trace:run': p.up = 0.3; p.beat = 0.1; p.headY = 0; p.shiver = k * 0.7; break
      case 'mend:warn': p.lift = -0.35 * this.mid * smooth(k * 3); p.back = 1.1; p.beat = 0.02; p.headX = 0.6; p.headY = 0.4; p.shiver = k * 0.8; break
      case 'rocks:open': case 'flash:open': case 'wave:open': case 'hush:open': case 'still:open': case 'creep:open': case 'storm:open': case 'trace:open': p.beat = 0.26; p.rate = 3.6; p.headY = Math.sin(time * 3) * 0.45; p.headX = 0.15; p.up = -0.05; p.jaw = 0.25; p.lift = -0.08 * this.mid; break
      case 'leap': p.pitch = -0.4 + k * 0.8; p.up = 0.8 - k * 1.5; p.beat = 0; p.jaw = 0.4; quick = 18; break
      case 'rear': p.pitch = -0.6 * smooth(k * 2.4); p.up = 0.9 * smooth(k * 2.4); p.beat = 0.05; p.headX = -0.4; p.jaw = 0.4; quick = 20; break
      case 'gaze': p.up = 0.55; p.beat = 0.03; p.headX = 0; p.shiver = 0.4; quick = 16; break
      case 'slam': p.lift = -0.3 * this.mid + 0.5 * smooth((s.t - 0.45) / 0.3); p.pitch = -0.7 * smooth((s.t - 0.4) / 0.25); p.back = 1; p.beat = 0.1; quick = 18; break
    }
    if (look && (s.fond ? s.act === 'idle' || LOOKS.has(s.act) : this.small && LOOKS.has(s.act))) p.headX = Math.max(-0.62, p.headX - clamp(Math.atan2((look.y ?? 1) - (s.y || 0) - this.mid - 0.15, Math.max(0.3, Math.hypot(look.x - s.x, look.z - s.z))) * 0.75, 0, 0.6)) // up to the face of whoever stands before it
    if (this.arms < 1) { for (const key of ['up', 'back', 'limp', 'beat']) p[key] *= this.arms; p.pitch *= 0.5; p.roll *= 0.5; p.headZ *= 0.5 }
    if (s.lean) { p.headZ += s.lean * 0.4; if (!this.hops) p.roll += s.lean }
    const n = this.now, glide = 1 - Math.exp(-quick * dt)
    for (const key in p) n[key] = lerp(n[key], p[key], glide)
    this.flinch = Math.max(0, this.flinch - dt * 4)
    this.stroke += dt * n.rate
    if (this.foot !== undefined && !['appear', 'dig'].includes(s.act)) n.lift = Math.max(n.lift, this.floor - (s.y || 0)) // feet stay above the floor
    this.pose(n, s)
  }

  pose(n, s) {
    const { rig, time, stroke } = this, bob = this.hops ? 0 : Math.sin(time * 1.3) * 0.022 * (1 - n.limp), beat = Math.sin(stroke)
    const shiver = Math.sin(time * 70) * 0.005 * n.shiver
    rig.move('hips', shiver, n.lift + bob - (this.hops ? 0 : beat * n.beat * 0.05), n.slide - this.flinch * 0.04)
    rig.turn('hips', n.pitch - (s.tip || 0) + Math.sin(time * 0.9) * 0.02 - this.flinch * 0.08, n.twist, n.roll + Math.sin(time * 0.7) * 0.03)
    rig.turn('neck', n.headX * 0.45 - n.pitch * 0.4 + (s.tip || 0) * 0.35, n.headY * 0.4 + this.aim * 0.4, n.headZ * 0.3)
    rig.turn('head', n.headX * 0.55 - n.pitch * 0.3 + (s.tip || 0) * 0.35, n.headY * 0.55 + this.aim * 0.6, n.headZ * 0.7)
    rig.turn('jaw', n.jaw * 0.6)
    const wag = Math.sin(time * 1.6) * 0.14
    rig.turn('tail1', -n.tailX * 0.4, n.tailY * 0.5 + wag); rig.turn('tail2', -n.tailX * 0.3, n.tailY * 0.5 + wag * 1.4); rig.turn('tail3', 0, wag * 1.8)
    // The front flippers beat like wings, their ends a little late; the hind ones steer.
    for (const [side, way] of [['L', 1], ['R', -1]]) {
      const lag = Math.sin(stroke - 0.9), raise = n.up * (1 - Math.abs(this.raised)) - this.raised + beat * n.beat - n.limp * 0.35, feather = Math.cos(stroke) * n.beat * 0.55
      rig.turn(`F${side}1`, feather, way * n.back * 1.05, way * raise * 0.8)
      rig.turn(`F${side}2`, feather * 0.5, way * n.back * 0.35, way * (n.up * 0.3 + lag * n.beat * 0.75 - n.limp * 0.3))
      rig.turn(`F${side}3`, 0, 0, way * (Math.sin(stroke - 1.6) * n.beat * 0.5 - n.limp * 0.2))
      const kick = Math.sin(stroke + (way > 0 ? 0 : 1.2))
      rig.turn(`B${side}1`, kick * 0.16 * (0.4 + n.beat), way * n.back * 0.3, way * (n.up * 0.25 - n.limp * 0.35 + kick * 0.12))
      rig.turn(`B${side}2`, Math.sin(stroke - 0.8) * 0.2 * (0.4 + n.beat), 0, 0)
    }
  }
}
