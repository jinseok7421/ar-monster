// What makes a seated creature soft. Its joints hardly move, so the whole body does: it is pressed flat and springs up, leans,
// tips to a side, turns and leaves the floor, on springs that swing past where they are going. It tips round the floor it sits on, or
// round its own middle if it hangs in the air.
import { Vector3 } from 'three'
import { clamp, smooth } from '../game/math.js'

const REST = { squash: 1, lean: 0, tilt: 0, spin: 0, jump: 0, puff: 1 } // squash: its height, and as much wider as it is lower
const HARD = { squash: 190, lean: 150, tilt: 130, puff: 120 }, DAMP = 0.34 // how stiff the springs are; 1 would never swing past

export class Bounce {
  constructor(body, { hops = false, arms = 1, wide = 0.7, mid = 0 } = {}) {
    Object.assign(this, { body, hops, wide, pivot: hops ? 0 : mid, place: body.position.clone(), at: new Vector3(), most: (hops ? 1 : 0.6) * (arms < 1 ? 0.45 : 1), time: Math.random() * 10, step: 0, jump: 0, spin: 0 })
    this.now = { ...REST }
    this.pace = { squash: 0, lean: 0, tilt: 0, puff: 0 }
  }

  hit(strength) { this.pace.squash -= 3.2 * strength * this.most; this.pace.lean -= 2.2 * strength * this.most; this.pace.tilt += (Math.random() - 0.5) * 3 * strength * this.most }

  // The pose asked for by what it is doing; the springs do the rest.
  aim(s) {
    const { time } = this, k = s.length ? clamp(s.t / s.length, 0, 1) : 0, d = s.data || {}, p = { ...REST }, go = clamp((s.speed || 0) / 1.2, 0, 1), up = (v) => Math.max(0, Math.sin(v))
    const breath = Math.sin(time * 2.1); p.squash = 1 + breath * 0.022
    p.tilt = Math.sin(time * 0.8) * 0.035
    switch (s.act + (s.phase ? ':' + s.phase : '')) {
      case 'appear': p.squash = k < 0.75 ? 1.16 : 1; break // stretched as it shoots up, then it settles
      case 'charge:feint': p.squash = 1.1 - 0.16 * smooth(k * 2); p.lean = -0.2 * (1 - k); p.tilt = Math.sin(time * 16) * 0.09; break // skids to a stop and wags
      case 'charge:warn': p.squash = 1 - 0.24 * smooth(k * 1.5); p.lean = -0.24 * smooth(k * 1.5); p.tilt = Math.sin(time * 34) * 0.03 * k; break // draws itself in like a spring
      case 'charge:aim': p.squash = 0.74; p.lean = -0.28; p.tilt = Math.sin(time * 40) * 0.035; break
      case 'charge:run': if (d.spot) { p.squash = 1.16 - 0.2 * k; p.lean = 0.22 - 0.4 * k; break } p.squash = 1.08; p.lean = 0.24; p.jump = Math.abs(Math.sin(time * 13)) * 0.07; break
      case 'charge:open': p.squash = 0.92 + Math.sin(time * 9) * 0.04 * (1 - k); p.tilt = Math.sin(time * 7) * 0.2 * (1 - k); p.lean = 0.1 * (1 - k); break
      case 'sweep:warn': p.squash = 1 - 0.2 * smooth(k * 1.6); p.spin = -0.5 * smooth(k * 1.6); p.tilt = 0.12 * smooth(k * 1.6); break // winds itself up
      case 'sweep:open': p.spin = s.t < 0.42 ? -0.5 + (Math.PI * 2 + 0.5) * smooth(s.t / 0.42) : 0; p.squash = s.t < 0.42 ? 1.06 : 0.95; p.jump = s.t < 0.42 ? Math.sin(s.t / 0.42 * Math.PI) * 0.1 : 0; p.tilt = s.t < 0.42 ? -0.14 : Math.sin(time * 6) * 0.1 * (1 - k); break
      case 'rocks:warn': p.lean = -0.24 * smooth(k * 1.4); p.squash = 1 + 0.12 * smooth(k * 1.4); p.puff = 1 + 0.05 * k; break
      case 'rocks:throw': { const snap = s.t < 0.17; p.lean = snap ? 0.14 : -0.16; p.squash = snap ? 0.84 : 1.06; break }
      case 'flash:warn': p.puff = 1 + 0.13 * smooth(k * 1.3); p.lean = -0.14 * smooth(k * 2); p.squash = 1 + Math.sin(time * 26) * 0.012 * k; break // swells with light
      case 'flash:open': p.puff = 0.97; p.squash = 0.9; break
      case 'wave:warn': p.squash = 1 + 0.16 * smooth(k * 1.4); p.jump = 0.2 * smooth((k - 0.45) / 0.5); break
      case 'wave:run': p.squash = s.t < 0.22 ? 0.66 : 0.95; p.lean = s.t < 0.22 ? -0.12 : 0; break // down on the floor with all its weight
      case 'swell:warn': { const high = d.rings?.[0].high; p.squash = 1 + (high ? 0.16 : -0.2) * smooth(k * 1.6); p.jump = high ? 0.12 * smooth(k * 1.6) : 0; break }
      case 'swell:run': { const next = d.rings?.find((r) => !r.sent); p.squash = next ? (next.high ? 1.14 : 0.82) : 0.96; break }
      case 'blade:warn': p.tilt = -(d.slant || 0) * 0.28 * smooth(k * 2); p.lean = -0.16 * smooth(k * 1.6); break
      case 'blade:fly': p.tilt = (d.slant || 0) * 0.2; p.lean = 0.26; p.squash = 0.92; break
      case 'dive:rise': p.squash = 1.14; break
      case 'dive:warn': p.squash = 0.9; p.lean = 0.2 * k; break
      case 'dive:fall': p.squash = 1.2; p.lean = 0.3; break
      case 'dive:open': p.squash = k < 0.2 ? 0.66 : 0.93; p.tilt = Math.sin(time * 6) * 0.12 * (1 - k); break
      case 'hush:warn': case 'hush:listen': p.squash = 0.84; p.tilt = Math.sin(time * 1.1) * 0.08; break
      case 'still:warn': p.squash = s.t < 0.22 ? 0.72 : 0.92; p.lean = 0.12; break
      case 'still:notice': case 'still:blink': case 'creep:warn': p.squash = 0.93; p.lean = 0.08; break
      case 'still:stare': p.squash = 1.08; p.tilt = 0; break
      case 'creep:run': p.squash = 1; p.tilt = 0; p.lean = 0.1; break
      case 'creep:swipe': p.lean = s.t < 0.2 ? 0.4 : 0; p.squash = s.t < 0.2 ? 1.12 : 0.94; break
      case 'storm:notice': case 'storm:warn': case 'storm:back': { const strike = s.t > s.length - 0.16; p.squash = strike ? 0.74 : 1 + 0.14 * smooth(k * 1.6); p.lean = strike ? 0.2 : -0.2 * smooth(k * 1.6); break }
      case 'trace:warn': p.tilt = Math.sin(s.t * 6.5) * 0.16; p.squash = 0.95 + Math.abs(Math.sin(s.t * 6.5)) * 0.08; break
      case 'mend:warn': p.squash = 0.8; p.lean = 0.12; break
      case 'rocks:open': case 'wave:open': case 'hush:open': case 'still:open': case 'creep:open': case 'storm:open': case 'trace:open': case 'swell:open': case 'blade:open': p.squash = 0.93 + Math.sin(time * 5) * 0.035; p.lean = 0.06; p.tilt = Math.sin(time * 2.4) * 0.07; break // out of breath
      case 'stagger': p.squash = 0.9 + Math.sin(time * 8.4) * 0.05; p.tilt = Math.sin(time * 4.2) * 0.24; p.lean = Math.cos(time * 4.2) * 0.1; break
      case 'down': p.squash = 0.87 + breath * 0.02; p.tilt = 0.09; p.lean = 0; break // tired, its face still to be seen
      case 'hop': p.jump = Math.sin(k * Math.PI) * 0.16; p.squash = k < 0.12 || k > 0.92 ? 0.78 : 1.12; break
      case 'happy': { const b = time * 6.2; p.jump = Math.abs(Math.sin(b)) * 0.17; p.squash = 0.86 + Math.abs(Math.sin(b)) * 0.26; p.tilt = Math.sin(b) * 0.14; break }
      case 'taunt': { const b = time * 7; p.jump = Math.abs(Math.sin(b)) * 0.07; p.squash = 0.88 + Math.abs(Math.sin(b)) * 0.2; p.lean = -0.12; break }
      case 'stroked': p.squash = 0.93 + Math.sin(time * 3) * 0.025; p.tilt = 0.15; break
      case 'eat': { const dip = s.t < 0.6; p.lean = dip ? 0.14 : 0; p.squash = dip ? 0.93 : 0.98 + Math.sin(time * 15) * 0.03; break }
      case 'sleep': p.squash = 0.84 + Math.sin(time * 1.5) * 0.035; p.lean = 0.08; p.tilt = 0.06; break
      case 'sit': p.squash = 0.95 + breath * 0.022; break
      case 'sing': p.squash = 1.08 + Math.sin(time * 6) * 0.04; p.lean = -0.14; p.tilt = Math.sin(time * 3) * 0.12; break
      case 'leap': p.squash = 1.2; p.lean = 0.3 - k * 0.5; break
      case 'rear': p.squash = 1.16; p.lean = -0.26 * smooth(k * 2.4); break
      case 'gaze': p.squash = 1.08; break
      case 'slam': p.squash = s.t < 0.45 ? 0.7 : 1.2; p.lean = s.t < 0.45 ? -0.1 : 0.24; break
      default: if (this.hops && go > 0.05) { // along the floor in small leaps, from one side to the other
        const b = Math.sin(this.step); p.jump = Math.abs(b) * 0.12 * go; p.squash = 1 + (Math.abs(b) - 0.42) * 0.3 * go; p.tilt = Math.sign(b) * Math.abs(Math.cos(this.step)) * 0.1 * go; p.lean = 0.1 * go
      }
    }
    if (s.lean && this.hops) p.tilt += s.lean * 0.8
    return p
  }

  update(dt, s) {
    this.time += dt
    const go = clamp((s.speed || 0) / 1.2, 0, 1); this.step += dt * (5 + go * 3)
    const p = this.aim(s), n = this.now, { most } = this
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) { // small steps, or a slow phone would throw the springs about
      const h = Math.min(left, 1 / 120)
      for (const key in HARD) { const aim = REST[key] + (p[key] - REST[key]) * most; this.pace[key] += ((aim - n[key]) * HARD[key] - this.pace[key] * 2 * Math.sqrt(HARD[key]) * DAMP) * h; n[key] += this.pace[key] * h }
    }
    n.squash = clamp(n.squash, 0.55, 1.35); n.lean = clamp(n.lean, -0.5, 0.55); n.tilt = clamp(n.tilt, -0.45, 0.45); n.puff = clamp(n.puff, 0.9, 1.2)
    n.jump += (p.jump * most - n.jump) * (1 - Math.exp(-28 * dt))
    n.spin = p.spin ? n.spin + (p.spin - n.spin) * (1 - Math.exp(-40 * dt)) : Math.abs(n.spin) > Math.PI ? 0 : n.spin * Math.exp(-9 * dt) // a whole turn ends where it began
    const { body } = this, flat = n.puff / Math.sqrt(n.squash)
    body.scale.set(flat, n.squash * n.puff, flat)
    body.rotation.set(n.lean, n.spin, n.tilt, 'YXZ')
    const edge = this.hops ? (Math.abs(Math.sin(n.tilt)) + Math.abs(Math.sin(n.lean)) * 0.6) * this.wide * 0.22 : 0 // the edge it tips over does not sink in
    this.at.set(0, this.pivot, 0).multiply(body.scale).applyQuaternion(body.quaternion)
    body.position.set(-this.at.x, this.pivot - this.at.y + n.jump + edge, -this.at.z).add(this.place)
  }
}
