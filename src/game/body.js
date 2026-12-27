// Turns the phone's raw position into the player's position in the room.
// The AR engine sometimes loses its place and jumps; a jump must not count as a step,
// so the room is moved along with it and the monster keeps its distance to the player.
import { clamp } from './math.js'

const FASTEST = 5 // m/s; no player moves a phone faster than this
const SMALLEST_JUMP = 0.12
const BRISK = 2.2 // m/s; what a player may really have covered while the place was unsure for a moment

export class Body {
  constructor() {
    this.x = 0; this.y = 1.4; this.z = 0
    this.shift = { x: 0, z: 0 } // where the room now lies in the engine's space
    this.stand = 1.4
    this.duck = 0
    this.usual = 1.4 // height at which the phone is mostly held
    this.pace = 0 // metres per second, without the trembling of a hand
    this.look = { x: 0, y: 0, z: -1 } // set by the stage
    this.roll = 0 // and so is this: how far the phone is tilted, clockwise as the player sees it
    this.trail = []
    this.time = 0
    this.steady = false // false: hold the fight still
    this.away = true // true: long enough without a place to tell the player
    this.jumps = 0
    this.bump = 0 // metres the engine has jumped up or down so far
    this.lost = 0
    this.breaks = 0 // times the phone lost its place for longer; the fight goes easy on the player afterwards
    this.before = null // where the player was when the place became unsure
    this.raw = null
    this.badFor = 0
    this.goodFor = 0
    this.resting = false
    this.holding = false // about to go on: the fight still stands, but the player already moves in the room
  }

  // The player left the page and is back: hold everything until they say so.
  // No shelter for this: whoever goes on gets time to look first (see goOn in main.js).
  rest() { this.resting = true; this.holding = false; this.steady = false; this.goodFor = 0; this.trail.length = 0 }
  wake() { this.resting = this.holding = false }

  update(dt, raw, tracked) {
    const now = { x: raw.x, y: raw.y, z: raw.z }
    // The fight stops at the first frame without a sure place: a hit then would be unfair.
    if (!tracked) {
      if (!this.badFor) this.before = { x: this.x, y: this.y, z: this.z }
      this.badFor += dt
      this.goodFor = 0
      this.steady = false
      if (this.badFor > 0.35 && !this.away) { this.away = true; this.lost++; if (!this.resting) this.breaks++ }
    } else {
      this.goodFor += dt
      if (this.goodFor > (this.away ? 0.4 : 0.1)) { this.away = false; this.steady = !this.resting }
    }
    if (this.raw) {
      const dx = now.x - this.raw.x, dy = now.y - this.raw.y, dz = now.z - this.raw.z
      const moved = Math.hypot(dx, dy, dz)
      // Some engines hold the picture still while they are unsure and then show the whole step at once.
      const jump = moved > SMALLEST_JUMP && moved / Math.max(dt + this.badFor, 1 / 120) > FASTEST
      // While the place is unknown for longer the room follows the phone, so nothing slides past the player.
      const idle = this.resting && !this.holding
      if (jump || this.away || idle) this.shiftBy(dx, dz)
      // Height is left alone (the engine keeps the floor at 0), but a jump up or down is no crouch. Going down while the
      // place is unsure is one: whoever crouches must not be struck because the phone lost its place on the way.
      if (jump || idle) this.raise(dy)
      if (jump) this.jumps++
    }
    this.raw = now
    if (tracked && this.badFor) {
      // Sure again after a moment: what a person cannot have walked meanwhile was the engine putting itself right.
      const b = this.before, dx = now.x - this.shift.x - b.x, dz = now.z - this.shift.z - b.z
      if (!this.away && Math.hypot(dx, dz) > SMALLEST_JUMP + BRISK * this.badFor) { this.shiftBy(dx, dz); this.jumps++ }
      this.badFor = 0
    }
    this.x = now.x - this.shift.x
    this.y = now.y
    this.z = now.z - this.shift.z

    // Standing height follows a rise quickly and a drop slowly, so a crouch stands out.
    const rate = this.y > this.stand ? 5 : 0.12
    const still = this.resting && !this.holding // a break must not turn a crouch into standing
    if (!still) this.stand += (this.y - this.stand) * clamp(rate * dt, 0, 1)
    this.duck = Math.max(0, this.stand - this.y)
    if (!still) this.usual += (this.y - this.usual) * clamp(0.45 * dt, 0, 1)
    this.measurePace(dt)
  }

  shiftBy(dx, dz) { this.shift.x += dx; this.shift.z += dz; this.trail.length = 0 }
  raise(dy) { this.stand += dy; this.usual += dy; this.bump += dy; this.trail.length = 0 }

  // Net movement of a smoothed path over the last half second: trembling cancels out, a step does not.
  measurePace(dt) {
    this.time += dt
    const { trail } = this, last = trail.at(-1) || this, k = 1 - Math.exp(-dt * 9)
    trail.push({ t: this.time, x: last.x + (this.x - last.x) * k, y: last.y + (this.y - last.y) * k, z: last.z + (this.z - last.z) * k })
    while (this.time - trail[0].t > 0.5) trail.shift()
    const a = trail[0], b = trail.at(-1), span = b.t - a.t
    this.settled = span > 0.2 // enough of a path to judge by
    this.pace = this.settled ? Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / span : 0
  }
}
