// Attacks of the forest creature. Each asks the player's body for something the stone one never does:
// look away, lift the phone, or stand perfectly still.
import { angleTo, dist, smooth, toRoom, turn, wrap } from './math.js'
import { MIND } from './mind.js'

export const WAYS = {
  flash: { warn: 1.7, open: 1.5, second: 1.6 }, // second: grown by the moon, it flares up twice
  wave: { warn: 1.0, speed: 2.1, lift: 0.17, open: 1.2, life: 1.7, second: 0.75 }, // second: grown with thorns, another ring follows so much later
  hush: { fade: 0.9, length: 3.2, pace: 0.42, open: 2.4 },
}

// Whether the light in its chest is on the player's screen. The page asks the camera (`me.sees`);
// without one, a phone held upright shows about 19 degrees to each side and 32 up and down.
export function watches(g, me) {
  const f = g.foe, chest = g.where?.(g.chest) || toRoom(f, g.chest)
  if (me.sees) return me.sees(chest)
  if (!me.look) return true
  const flat = Math.hypot(chest.x - me.x, chest.z - me.z)
  const side = Math.abs(wrap(Math.atan2(me.look.x, me.look.z) - angleTo(me, chest)))
  const tilt = Math.abs(Math.atan2(me.look.y, Math.hypot(me.look.x, me.look.z)) - Math.atan2(chest.y - me.y, flat))
  return side < 0.36 && tilt < 0.58
}
// How far the phone is above where it is mostly held. `bump`: jumps of the tracking, which are no lifting.
export const lifted = (f, me) => me.y - (me.bump || 0) - (f.data.base ?? me.usual - (me.bump || 0))

export const ATTACKS = {
  // Its chest flares up. The weak spot lies open the whole time, but whoever still looks at it is blinded.
  flash: {
    start(g, w) {
      const read = g.read('flash'), length = Math.max(1.25, WAYS.flash.warn * w)
      g.go('flash', read?.kind === 'look' ? Math.max(MIND.move + MIND.stay, length) : length, 'warn', { read: read?.kind === 'look' ? read.way : 0 })
    },
    update(g, dt, me, target, done) {
      const f = g.foe
      if (f.phase !== 'warn') { if (done) g.go('circle', 0.6 * g.rest); return }
      // Whoever always turns the same way finds the light there. It is in place long before it bursts.
      if (f.data.read && target === me && f.t < MIND.move + dt) {
        f.data.from ??= { a: angleTo(me, f), r: Math.max(1.3, dist(me, f)) }
        const a = f.data.from.a + f.data.read * MIND.turn * smooth(f.t / MIND.move), to = { x: me.x + Math.sin(a) * f.data.from.r, z: me.z + Math.cos(a) * f.data.from.r }
        f.speed = Math.min(2, dist(f, to) / Math.max(dt, 1e-4)); f.x = to.x; f.z = to.z
      }
      f.yaw = turn(f.yaw, angleTo(f, target), dt * 4)
      const blind = watches(g, me)
      if (blind) f.data.seen = g.time
      if (!done) return
      g.emit('flash')
      if (target === me) {
        if (blind) { if (f.data.read) g.mind.caught = 'look'; g.hurt('flash') }
        else {
          g.dodged(g.time - (f.data.seen ?? -9) < 0.5)
          const away = me.look ? wrap(Math.atan2(me.look.x, me.look.z) - angleTo(me, f)) : 0
          if (f.data.read) { if (away * f.data.read < 0) g.surprised('look') } // turning even further the usual way is no surprise
          else if (!f.data.second) { if (Math.abs(away) > 0.25) g.mind.saw('look', Math.sign(away)); else g.mind.forget('look') }
        }
      }
      if (g.form === 'moon' && !f.data.second) { g.emit('again', { act: 'flash' }); return g.go('flash', Math.max(1.4, WAYS.flash.second * g.warnScale()), 'warn', { second: true }) }
      g.go('flash', WAYS.flash.open * g.haste, 'open')
    },
  },
  // Stamps on the ground: a ring runs outwards along the floor and must pass below the phone.
  wave: {
    start(g, w) { g.read('wave'); g.go('wave', Math.max(0.7, WAYS.wave.warn * w), 'warn') },
    update(g, dt, me, target, done) {
      const f = g.foe
      if (f.phase === 'warn') {
        f.yaw = turn(f.yaw, angleTo(f, me), dt * 4)
        f.data.base = Math.min(f.data.base ?? 9, (me.usual ?? me.y) - (me.bump || 0))
        if (done) { g.go('wave', WAYS.wave.life + (g.form === 'thorn' ? WAYS.wave.second : 0), 'run', { base: f.data.base, low: g.time, reach: 0, left: g.form === 'thorn' ? 1 : 0 }); g.emit('wave', { x: f.x, z: f.z, speed: WAYS.wave.speed }) }
      } else if (f.phase === 'run') {
        const d = dist(f, me), before = f.data.reach
        f.data.reach = f.t * WAYS.wave.speed
        const up = lifted(f, me) >= WAYS.wave.lift
        if (!up) f.data.low = g.time
        if (f.t <= WAYS.wave.life + dt && before < d && f.data.reach >= d) { if (up) g.dodged(g.time - f.data.low < 0.35); else g.hurt('wave') }
        if (g.form === 'thorn') { // the second ring
          const then = f.t - WAYS.wave.second, was = then - dt
          if (was < 0 && then >= 0) { f.data.left = 0; g.emit('wave', { x: f.x, z: f.z, speed: WAYS.wave.speed }) }
          if (was * WAYS.wave.speed < d && then * WAYS.wave.speed >= d) { f.data.over = true; if (up) g.dodged(false); else g.hurt('wave') }
        }
        if (done) g.go('wave', WAYS.wave.open * g.haste, 'open')
      } else if (done) g.go('circle', 0.6 * g.rest)
    },
  },
  // Fades from sight and listens. Moving or shooting gives the player away; whoever keeps still
  // finds it right in front of them, unguarded.
  hush: {
    start(g) { g.read('hush'); g.go('hush', WAYS.hush.fade, 'warn') },
    update(g, dt, me, target, done) {
      const f = g.foe, H = WAYS.hush
      if (f.phase === 'warn') { if (done) { g.noise = false; g.go('hush', H.length, 'listen', { side: g.rand() < 0.5 ? -1 : 1 }) } return }
      if (f.phase === 'listen') {
        // Creeps along an arc in front of the player.
        const a = angleTo(me, f) + f.data.side * dt * 0.35, r = Math.max(1.25, dist(me, f) - dt * 0.25)
        const to = { x: me.x + Math.sin(a) * r, z: me.z + Math.cos(a) * r }
        f.speed = Math.min(0.5, dist(f, to) / Math.max(dt, 1e-4))
        f.x = to.x; f.z = to.z
        f.yaw = turn(f.yaw, angleTo(f, me), dt * 4)
        if (target === me && f.t > 0.35 && ((me.pace || 0) > H.pace || g.noise)) { g.hurt('hush'); g.emit('pounce'); return g.go('hop', 0.6, '', { to: g.chooseSpot(me) }) }
        if (done) { if (target === me) g.dodged(false); g.go('hush', H.open, 'open') }
        return
      }
      if (done) g.go('circle', 0.5 * g.rest)
    },
  },
}
