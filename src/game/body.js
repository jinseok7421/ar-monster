// Turns the phone's raw position into the player's position in the room.
// The AR engine sometimes loses its place and jumps; a jump must not count as a step,
// so the room is moved along with it and the monster keeps its distance to the player.
import { clamp } from './math.js'

const FASTEST = 5 // m/s; no player moves a phone faster than this
const SMALLEST_JUMP = 0.12

export class Body {
  constructor() {
    this.x = 0; this.y = 1.4; this.z = 0
    this.shift = { x: 0, z: 0 } // where the room now lies in the engine's space
    this.stand = 1.4
    this.duck = 0
    this.steady = false // false: hold the fight still
    this.away = true // true: long enough without a place to tell the player
    this.jumps = 0
    this.lost = 0
    this.raw = null
    this.badFor = 0
    this.goodFor = 0
  }

  update(dt, raw, tracked) {
    const now = { x: raw.x, y: raw.y, z: raw.z }
    // The fight stops at the first frame without a sure place: a hit then would be unfair.
    if (!tracked) {
      this.badFor += dt
      this.goodFor = 0
      this.steady = false
      if (this.badFor > 0.35 && !this.away) { this.away = true; this.lost++ }
    } else {
      this.goodFor += dt
      this.badFor = 0
      if (this.goodFor > (this.away ? 0.4 : 0.1)) { this.steady = true; this.away = false }
    }
    if (this.raw) {
      const dx = now.x - this.raw.x, dy = now.y - this.raw.y, dz = now.z - this.raw.z
      const moved = Math.hypot(dx, dy, dz)
      const jump = moved > SMALLEST_JUMP && moved / Math.max(dt, 1 / 120) > FASTEST
      if (jump || !this.steady) {
        // While the place is unknown the room follows the phone, so nothing slides past the player.
        // Height is left alone (the engine keeps the floor at 0), but a jump up or down is no crouch.
        this.shift.x += dx; this.shift.z += dz
        this.stand += dy
        if (jump) this.jumps++
      }
    }
    this.raw = now
    this.x = now.x - this.shift.x
    this.y = now.y
    this.z = now.z - this.shift.z

    // Standing height follows a rise quickly and a drop slowly, so a crouch stands out.
    const rate = this.y > this.stand ? 5 : 0.12
    this.stand += (this.y - this.stand) * clamp(rate * dt, 0, 1)
    this.duck = Math.max(0, this.stand - this.y)
  }

}
