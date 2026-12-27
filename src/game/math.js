export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
export const lerp = (a, b, k) => a + (b - a) * k
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const angleTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z)
export const smooth = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k) }

export function turn(yaw, target, step) {
  const d = wrap(target - yaw)
  return Math.abs(d) <= step ? target : yaw + Math.sign(d) * step
}

// Same seed, same fight: lets the tests replay one.
export function random(seed) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// A point given in a creature's own space (x right-hand side, y up, z forward) -> the room.
// `tip`: how far it leans back, around the height `mid`; that lifts its head and turns its belly forwards.
export function toRoom(body, p) {
  const s = Math.sin(body.yaw), c = Math.cos(body.yaw)
  let { x, y, z } = p
  if (body.tip) { const h = y - body.mid, a = Math.sin(body.tip), b = Math.cos(body.tip); y = body.mid + h * b + z * a; z = z * b - h * a }
  return { x: body.x + x * c + z * s, y: y + (body.y || 0), z: body.z - x * s + z * c }
}

// Distance along the ray to a ball, or Infinity.
export function rayBall(o, d, c, r) {
  const x = o.x - c.x, y = o.y - c.y, z = o.z - c.z
  const b = x * d.x + y * d.y + z * d.z
  const q = b * b - (x * x + y * y + z * z - r * r)
  if (q < 0) return Infinity
  const t = -b - Math.sqrt(q)
  return t > 0 ? t : Infinity
}
