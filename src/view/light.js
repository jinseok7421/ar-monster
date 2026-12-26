// How bright the player's room is and which colour its light has, from a tiny copy of the camera
// picture. The monster is lit the same way; without that it shines like a sticker in a dim room.

// pixels: RGBA bytes. Returns the brightness of the picture (0..1) and its colour cast as r, g, b around 1.
export function measure(pixels) {
  let r = 0, g = 0, b = 0, n = 0
  for (let i = 0; i + 3 < pixels.length; i += 4) { r += pixels[i]; g += pixels[i + 1]; b += pixels[i + 2]; n++ }
  if (!n) return null
  r /= n * 255; g /= n * 255; b /= n * 255
  const level = 0.3 * r + 0.59 * g + 0.11 * b
  if (level < 0.004) return null // no picture yet
  return { level, tint: [r / level, g / level, b / level] }
}

const clamp = (v, low, high) => Math.min(high, Math.max(low, v))

// The part of the lamps that is left (1: as in a well-lit room), and their colour. Floors are coloured
// too, and a camera evens out much of the light by itself, so both are followed only in part.
export function lamps({ level, tint }) {
  return { strength: clamp(0.26 + (level - 0.08) * 1.95, 0.26, 1.12), colour: tint.map((t) => clamp(1 + (t - 1) * 0.45, 0.72, 1.3)) }
}

// Follows the room slowly, so that a white wall passing by does not make the monster flicker.
export class RoomLight {
  constructor() { this.now = null; this.wait = 0 }
  // Returns the lamps when there is something new to set.
  feed(pixels, dt) {
    if ((this.wait -= dt) > 0) return null
    this.wait = 0.25
    const seen = measure(pixels)
    if (!seen) return null
    if (!this.now) this.now = seen
    else {
      const k = 0.12
      this.now.level += (seen.level - this.now.level) * k
      this.now.tint = this.now.tint.map((t, i) => t + (seen.tint[i] - t) * k)
    }
    return lamps(this.now)
  }
}
