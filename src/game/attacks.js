// Attacks of the forest creature and of the one that swims through the air. Each asks the player's body for something
// the stone one never does: look away, lift the phone, stand perfectly still, tilt the phone, tell high from low.
// The horned keeper wants the player to come closer instead of getting away, and to draw a sign with the phone.
// The keeper of the deep gates turns looking itself round: it moves only unseen, and nobody may move while it looks.
import { angleTo, clamp, dist, smooth, toRoom, turn, wrap } from './math.js'
import { MIND } from './mind.js'

const DUCK = 0.2 // as in RULES
export const WAYS = {
  flash: { warn: 1.7, open: 1.5, second: 1.6 }, // second: grown by the moon, it flares up twice
  wave: { warn: 1.0, speed: 2.1, lift: 0.17, open: 1.2, life: 1.7, second: 0.75 }, // second: grown with thorns, another ring follows so much later
  hush: { fade: 0.9, length: 3.2, pace: 0.42, open: 2.4 },
  // slant: how far a blade leans; from, to: how far the phone may; aside: a step that is as good
  blade: { warn: 1.15, next: 0.85, least: 0.7, fly: 0.68, slant: 0.56, from: 0.28, to: 1.1, aside: 0.42, open: 1.7 },
  // high: above its usual place; near: how far in front of the player it hangs; struck: hits on the belly that bring it down
  dive: { rise: 0.85, warn: 1.4, least: 1.1, fall: 0.3, high: 0.85, near: 1.05, reach: 0.48, struck: 4, low: -0.8, open: 2.1 },
  // speed: how fast it comes while nobody looks; reach: where it strikes; push: how far a hit throws it back;
  // first, next: when the lights appear; burst: how long one waits before it strikes the player; side: how far to the side they hang
  creep: { warn: 1.1, least: 0.9, speed: 0.62, more: 0.03, reach: 0.95, push: 0.07, first: 0.2, next: 1.7, burst: 3.6, side: [0.8, 1.35], far: 1.5, open: 2.4, swipe: 0.5 },
  // warn: a crack runs to where the player stands while its eyes are shut; stare: they are open; settle: time to come to rest; drift: moving
  still: { warn: 1.35, least: 1.1, second: 0.95, stare: 1.75, settle: 0.5, drift: 0.19, side: 0.33, blink: 0.75, past: 0.4, open: 1.8 },
  // step: how much closer the player must come; near: never closer than this; stay: so far inside where the player stood it ends when it has seen through them; second: grown by the sky, it then strikes right round itself; back: how far away then
  storm: { warn: 2.0, least: 1.65, step: 0.6, near: 0.8, stay: 0.3, second: 1.7, back: 0.42, open: 2.2 },
  // A sign of lights in the air, to be followed with the middle of the screen. show: they light up one after the other; each, spare: time for it;
  // wide, tall: its size as angles from the player; catch: how near the middle must come; lefts over strike
  trace: { show: 0.95, each: 0.8, spare: 1.5, wide: 0.16, tall: 0.29, catch: 0.1, far: 1.2, open: 2.4, brisk: 0.4 },
  swell: { warn: 1.15, least: 0.85, speed: 2.1, life: 1.7, gap: 1.25, wall: 3, open: 1.6 }, // wall: where the echo turns back
}
// Whether the phone is tilted along with a blade. The blade then stands upright on the screen and passes by its edge.
export const leaning = (me, slant) => { const r = (me.roll || 0) * Math.sign(slant); return r > WAYS.blade.from && r < WAYS.blade.to }
// The next ring that will reach the player, if any: { at, high, back }.
export const nextRing = (f, me) => { const d = dist(f, me); return f.data.rings?.find((r) => f.t < crossing(r, d)) }
const crossing = (r, d) => r.at + (r.back ? 2 * WAYS.swell.wall - d : d) / WAYS.swell.speed

// Whether the light in its chest is on the player's screen. The page asks the camera (`me.sees`);
// without one, a phone held upright shows about 19 degrees to each side and 32 up and down.
export function watches(g, me, spot = g.chest) {
  const f = g.foe, chest = g.where?.(spot) || toRoom(f, spot)
  if (me.sees) return me.sees(chest)
  if (!me.look) return true
  const flat = Math.hypot(chest.x - me.x, chest.z - me.z)
  const side = Math.abs(wrap(Math.atan2(me.look.x, me.look.z) - angleTo(me, chest)))
  const tilt = Math.abs(Math.atan2(me.look.y, Math.hypot(me.look.x, me.look.z)) - Math.atan2(chest.y - me.y, flat))
  return side < 0.36 && tilt < 0.58
}
// How far the middle of the screen is from one of the lights of the sign, as an angle.
export function offNode(me, node) {
  const d = me.look, x = node.x - me.x, y = node.y - me.y, z = node.z - me.z, far = Math.hypot(x, y, z)
  return d && far > 0.05 ? Math.acos(clamp((d.x * x + d.y * y + d.z * z) / (far * Math.hypot(d.x, d.y, d.z)), -1, 1)) : Infinity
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
        if (blind) g.hurt('flash', f.data.read ? 'look' : null)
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
  // Blades of wind, each leaning to one side. Tilting the phone the same way lets one pass; so does a step.
  blade: {
    start(g, w) {
      g.read('blade')
      const left = (g.angry ? 2 : 1) + (g.level > 4 ? 1 : 0) + (g.habit.blades || 0)
      g.go('blade', Math.max(0.9, WAYS.blade.warn * w), 'warn', { slant: WAYS.blade.slant * (g.rand() < 0.5 ? 1 : -1), left })
    },
    update(g, dt, me, target, done) {
      const f = g.foe, B = WAYS.blade, d = f.data
      if (f.phase === 'open') { if (done) g.go('circle', 0.6 * g.rest); return }
      const safe = () => leaning(me, d.slant) || (f.phase === 'fly' && g.offLane(me) > B.aside)
      if (!safe()) d.bad = g.time
      if (f.phase === 'warn') {
        f.yaw = turn(f.yaw, angleTo(f, target), dt * 5)
        if (!done) return
        const yaw = angleTo(f, target)
        g.go('blade', B.fly, 'fly', { ...d, from: { x: f.x, z: f.z }, yaw, atMe: target === me, run: dist(f, target) })
        g.emit('blade', { from: { x: f.x, y: f.mid + f.y, z: f.z }, yaw, slant: d.slant, run: dist(f, target), length: B.fly })
      } else if (done) {
        if (d.atMe) { if (safe()) g.dodged(g.time - (d.bad ?? -9) < 0.45); else g.hurt('blade') }
        if (g.result) return
        if (d.left > 0) g.go('blade', Math.max(B.least, B.next * g.warnScale()), 'warn', { slant: d.slant * (g.rand() < 0.65 ? -1 : 1), left: d.left - 1 })
        else g.go('blade', B.open * g.haste, 'open')
      }
    },
  },
  // Rises over the player's head, marks a place on the floor and drops on it. Get out of the ring, or shoot it down by its belly.
  dive: {
    start(g, w) { const read = g.read('dive'); g.go('dive', Math.max(read ? MIND.notice : 0.7, WAYS.dive.rise * w), 'rise', { read: read?.kind === 'side' ? read.way : 0 }) },
    update(g, dt, me, target, done) {
      const f = g.foe, D = WAYS.dive, d = f.data
      if (f.phase === 'rise') {
        const a = angleTo(target, f), to = { x: target.x + Math.sin(a) * D.near, z: target.z + Math.cos(a) * D.near }
        g.walk(dt, to, 2.2)
        f.yaw = turn(f.yaw, angleTo(f, target), dt * 5)
        if (!done) return
        // Whoever always steps to the same side finds the ring there, and none where they stand.
        const read = target === me ? d.read : 0, yaw = angleTo(f, target), aside = read * (D.reach + 0.14)
        const spot = { x: target.x + Math.cos(yaw) * aside, z: target.z - Math.sin(yaw) * aside }
        g.go('dive', Math.max(D.least, D.warn * g.warnScale()), 'warn', { spot, read, atMe: target === me, from: { x: f.x, z: f.z }, yaw: angleTo(f, spot), struck: d.struck, second: d.second })
        g.emit('shadow', { at: spot, length: f.length, read })
      } else if (f.phase === 'warn' || f.phase === 'fall') {
        if (dist(me, d.spot) < D.reach) d.inside = g.time
        if (f.phase === 'warn' && !d.atMe) f.yaw = turn(f.yaw, angleTo(f, me), dt * 7) // over the pet: its belly has to be there to be shot at
        if (f.phase === 'fall') { const k = clamp(f.t / f.length, 0, 1) ** 1.6; f.x = d.start.x + (d.spot.x - d.start.x) * k; f.z = d.start.z + (d.spot.z - d.start.z) * k; f.y = d.start.y + (Math.max(D.low, -(g.kind.foot ?? 9)) - d.start.y) * k; f.tip = 0.45 - k * 0.75 }
        if (!done) return
        if (f.phase === 'warn') return g.go('dive', D.fall, 'fall', { ...d, start: { x: f.x, y: f.y, z: f.z } })
        g.emit('crash', { x: f.x, z: f.z })
        const side = g.sideOf(me)
        if (d.atMe && dist(me, d.spot) < D.reach) g.hurt('dive', d.read ? 'side' : null)
        else if (d.atMe) {
          g.dodged(g.time - (d.inside ?? -9) < 0.45)
          if (d.read) { if (side * d.read < 0) g.surprised('side') }
          else if (d.inside !== undefined) { if (Math.abs(side) > 0.25) g.mind.saw('side', Math.sign(side)); else g.mind.forget('side') }
        }
        if (g.result) return
        if (g.form === 'storm' && !d.second) { g.emit('again', { act: 'dive' }); return g.go('dive', Math.max(0.8, D.rise * g.warnScale()), 'rise', { read: 0, second: true }) }
        g.go('dive', D.open * g.haste, 'open')
      } else {
        // Dazed, it slides back to where it can be seen whole.
        const far = dist(f, me)
        if (far < 1.5 && f.t < 0.9) { const a = far > 0.1 ? angleTo(me, f) : f.yaw + Math.PI; g.walk(dt, { x: me.x + Math.sin(a) * 1.55, z: me.z + Math.cos(a) * 1.55 }, 2.4) }
        f.yaw = turn(f.yaw, angleTo(f, me), dt * 4)
        if (done) g.go('circle', 0.6 * g.rest)
      }
    },
  },
  // Calls the lightning down on everything but itself: come inside the circle at its feet. Its horn, its weak spot, glows meanwhile.
  storm: {
    start(g, w) {
      if (g.read('storm')?.kind === 'near') return g.go('storm', MIND.notice, 'notice', { from: dist(g.foe, g.me) }) // the sign first
      this.call(g, w)
    },
    call(g, w) {
      const S = WAYS.storm, me = g.me, target = g.target(me)
      g.go('storm', Math.max(S.least, S.warn * w), 'warn', { atMe: target === me, safe: Math.max(S.near * Math.max(0.85, g.space), dist(g.foe, target) - S.step), out: g.time })
      g.emit('clouds', { x: g.foe.x, z: g.foe.z, safe: g.foe.data.safe, length: g.foe.length })
    },
    update(g, dt, me, target, done) {
      const f = g.foe, S = WAYS.storm, d = f.data
      if (f.phase === 'open') { if (done) g.go('circle', 0.6 * g.rest); return }
      f.yaw = turn(f.yaw, angleTo(f, target), dt * 4)
      if (f.phase === 'notice') {
        if (!done) return
        if (target !== me) return this.call(g, g.warnScale())
        // Whoever always comes to its feet is awaited there. Where they stood when the sign showed they are safe.
        g.go('storm', S.second, 'back', { atMe: true, read: true, safe: Math.min(2.4, Math.max(Math.min(0.5, d.from * 0.7), d.from - S.stay)), out: g.time }) // however near that was
        return g.emit('clouds', { x: f.x, z: f.z, safe: f.data.safe, length: f.length, back: true })
      }
      const back = f.phase === 'back', well = back ? dist(me, f) > d.safe : dist(me, f) <= d.safe
      if (!well) d.out = g.time
      if (!done) return
      g.emit('thunder', { x: f.x, z: f.z, safe: d.safe, back })
      const struck = d.atMe && target === me && !well
      if (d.atMe && target === me) {
        if (well) { g.dodged(g.time - d.out < 0.4); if (d.read) g.surprised('near'); else if (!back) g.mind.saw('near') }
        else { const { hearts } = g; g.hurt('storm', d.read ? 'near' : null); if (back && g.hearts < hearts) g.stats.back = (g.stats.back || 0) + 1 }
      }
      if (g.result) return
      if (g.form === 'sky' && !back) { // and once more, this time at its own feet
        g.emit('again', { act: 'storm' })
        g.go('storm', S.second, 'back', { atMe: target === me, safe: Math.max(S.near, Math.min(d.safe + 0.3, dist(me, f) + S.back)), out: g.time })
        return g.emit('clouds', { x: f.x, z: f.z, safe: f.data.safe, length: f.length, back: true })
      }
      if (struck) return g.go('circle', 0.8 * g.rest) // only who dodged it finds it spent
      g.go('storm', S.open * g.haste, 'open')
    },
  },
  // Writes a sign of lights into the air. Whoever follows it with the phone in time breaks it, and its writer with it.
  trace: {
    start(g) {
      const T = WAYS.trace, me = g.me, target = g.target(me), f = g.foe
      g.read('trace')
      const count = 3 + (g.level > 4 ? 1 : 0) + (g.angry && g.level > 8 ? 1 : 0), side = g.rand() < 0.5 ? -1 : 1, down = g.rand() < 0.5 ? -1 : 1, mid = angleTo(me, f)
      // A bolt of lightning: from top to bottom or the other way, from side to side.
      const nodes = Array.from({ length: count }, (_, i) => {
        const a = mid + side * (i % 2 ? -1 : 1) * T.wide * (0.6 + g.rand() * 0.4), up = down * (1 - (2 * i) / (count - 1)) * T.tall - 0.06
        return { x: me.x + Math.sin(a) * T.far, y: me.y + Math.tan(up) * T.far, z: me.z + Math.cos(a) * T.far, lit: false }
      })
      g.go('trace', T.show, 'warn', { nodes, next: 0, atMe: target === me })
      g.emit('sign', { nodes, length: T.show })
    },
    update(g, dt, me, target, done) {
      const f = g.foe, T = WAYS.trace, d = f.data
      f.yaw = turn(f.yaw, angleTo(f, target), dt * 4)
      if (f.phase === 'warn') { if (done) g.go('trace', (T.spare + d.nodes.length * T.each) * Math.max(0.8, g.warnScale()) * g.delay, 'run', d); return }
      const last = d.last || me.look // between two pictures the phone may have swept right across a light
      for (const share of [0.34, 0.67, 1]) {
        const node = d.nodes[d.next]
        if (!node || !me.look) break
        const look = { x: last.x + (me.look.x - last.x) * share, y: last.y + (me.look.y - last.y) * share, z: last.z + (me.look.z - last.z) * share }
        if (offNode({ x: me.x, y: me.y, z: me.z, look }, node) < T.catch) { node.lit = true; d.next++; g.emit('node', { node, left: d.nodes.length - d.next, i: d.next - 1 }) }
      }
      d.last = me.look && { ...me.look }
      if (d.next >= d.nodes.length) {
        const brisk = f.t < f.length * T.brisk
        if (g.form === 'rune' && !d.second) { // the same sign from its end to its beginning
          const nodes = [...d.nodes].reverse().map((n) => ({ ...n, lit: false }))
          g.emit('again', { act: 'trace' }); g.go('trace', T.show * 0.7, 'warn', { nodes, next: 0, atMe: d.atMe, second: true })
          return g.emit('sign', { nodes, length: T.show * 0.7 })
        }
        g.dodged(brisk)
        g.energy = g.energyMax
        g.stagger(T.open)
        return g.emit('traced', { nodes: d.nodes })
      }
      if (!done) return
      g.emit('signBurst', { nodes: d.nodes.filter((n) => !n.lit) })
      if (d.atMe && target === me) g.hurt('trace')
      if (!g.result) g.go('circle', 0.8 * g.rest)
    },
  },
  // Rings that run out along the floor or at the height of the head: up with the phone for the one, down for the other.
  swell: {
    start(g, w) {
      g.read('swell')
      const high = g.rand() < 0.5, rings = [{ at: 0, high }]
      if (g.angry || g.level > 5) rings.push({ at: WAYS.swell.gap, high: g.rand() < 0.75 ? !high : high })
      g.go('swell', Math.max(WAYS.swell.least, WAYS.swell.warn * w), 'warn', { rings })
    },
    update(g, dt, me, target, done) {
      const f = g.foe, S = WAYS.swell, d = f.data
      if (f.phase === 'open') { if (done) g.go('circle', 0.6 * g.rest); return }
      const clear = (r) => (r.high ? me.duck >= DUCK : lifted(f, me) >= WAYS.wave.lift)
      if (f.phase === 'warn') {
        f.yaw = turn(f.yaw, angleTo(f, me), dt * 4)
        d.base = Math.min(d.base ?? 9, (me.usual ?? me.y) - (me.bump || 0))
        if (!done) return
        const back = g.form === 'echo' // these come back from the wall
        if (back) d.rings = [d.rings[0], { ...d.rings[0], back: true }]
        g.go('swell', back ? (2 * S.wall) / S.speed : S.life + d.rings.at(-1).at, 'run', { base: d.base, rings: d.rings })
        return
      }
      const was = f.t - dt, far = dist(f, me)
      for (const r of f.data.rings) {
        if (!r.sent && f.t >= r.at) { r.sent = true; if (!r.back) g.emit('swell', { x: f.x, z: f.z, speed: S.speed, high: r.high, wall: g.form === 'echo' ? S.wall : 0 }) }
        const at = crossing(r, far)
        if (!clear(r)) r.bad = g.time
        if (r.over || f.t < at || was > at + 0.2 || far > S.life * S.speed) continue
        r.over = true
        if (clear(r)) g.dodged(!r.back && g.time - (r.bad ?? -9) < 0.35); else g.hurt('swell')
        if (g.result) return
      }
      if (done) g.go('swell', S.open * g.haste, 'open')
    },
  },
  // A statue as long as it is seen. Lights to both sides want to be shot meanwhile, and behind the player's back it comes.
  creep: {
    start(g, w) {
      g.read('creep')
      g.go('creep', Math.max(WAYS.creep.least, WAYS.creep.warn * w), 'warn')
    },
    update(g, dt, me, target, done) {
      const f = g.foe, C = WAYS.creep, d = f.data
      if (f.phase === 'open' || f.phase === 'swipe') { if (done) g.go('circle', 0.6 * g.rest); return }
      if (f.phase === 'warn') {
        f.yaw = turn(f.yaw, angleTo(f, target), dt * 5)
        if (!done) return
        const count = 2 + (g.angry && g.level > 3 ? 1 : 0), side = g.rand() < 0.5 ? -1 : 1
        return g.go('creep', C.first + (count - 1) * C.next + C.burst + 0.6, 'run', { side, count, sent: 0, watched: true, eyes: g.kind.shape.find((s) => s.eyes) || g.chest })
      }
      while (d.sent < d.count && f.t >= C.first + d.sent * C.next) {
        const a = angleTo(me, f) + d.side * (d.sent % 2 ? -1 : 1) * (C.side[0] + g.rand() * (C.side[1] - C.side[0])), r = C.far * g.space
        const at = { x: me.x + Math.sin(a) * r, y: (me.usual ?? me.y) - 0.1 + (g.rand() - 0.5) * 0.4, z: me.z + Math.cos(a) * r }
        g.rocks.push({ id: g.time + d.sent, wisp: true, from: at, to: at, ...at, t: 0, length: C.burst * Math.min(1, g.warnScale() + 0.12), near: 0 })
        d.sent++
        g.emit('wisp', { rock: g.rocks.at(-1) })
      }
      const atMe = target === me, seen = atMe && watches(g, me, d.eyes)
      if (seen !== d.watched) { d.watched = seen; g.emit('watched', { seen }) }
      f.speed = 0
      if (!seen) {
        f.yaw = turn(f.yaw, angleTo(f, target), dt * 6)
        g.walk(dt, target, (atMe ? C.speed + C.more * Math.min(8, g.level) : 1.5) * g.space)
        if (dist(f, target) < (atMe ? C.reach * g.space : 0.7)) {
          g.emit('swipe', { atMe })
          if (atMe) g.hurt('creep')
          g.rocks = g.rocks.filter((r) => !r.wisp)
          if (!g.result) g.go('creep', C.swipe + (atMe ? 0 : 1.6), atMe ? 'swipe' : 'open')
          return
        }
      }
      if (!g.rocks.some((r) => r.wisp) && d.sent >= d.count) { if (atMe && !d.struck) g.dodged(dist(f, me) < (C.reach + 0.3) * g.space); g.go('creep', C.open * g.haste, 'open') }
      else if (done) g.go('creep', C.open * g.haste, 'open')
    },
  },
  // Shuts its eyes, and a crack runs along the floor: step aside. Then it opens them: whoever moves is struck.
  still: {
    start(g, w) {
      const read = g.read('still'), way = read?.kind === 'side' ? read.way : 0
      if (way) return g.go('still', MIND.notice, 'notice', { way }) // the sign first: the crack will run where the player always steps
      this.crack(g, Math.max(WAYS.still.least, WAYS.still.warn * w), { left: g.angry && g.level > 4 ? 1 : 0 })
    },
    crack(g, length, data) {
      const f = g.foe, target = g.target(g.me), read = target === g.me ? data.read || 0 : 0
      const yaw = angleTo(f, target) + (read ? Math.asin(clamp((MIND.aside * read) / Math.max(dist(f, target), 0.5), -0.8, 0.8)) : 0)
      f.yaw = yaw
      g.go('still', length, 'warn', { ...data, read, from: { x: f.x, z: f.z }, yaw, run: dist(f, target) + WAYS.still.past, atMe: target === g.me, inLane: 0 })
      g.emit('crack', { from: f.data.from, yaw, run: f.data.run, length, atMe: f.data.atMe, read })
    },
    update(g, dt, me, target, done) {
      const f = g.foe, S = WAYS.still, d = f.data, w = g.warnScale()
      if (f.phase === 'open') { if (done) g.go('circle', 0.6 * g.rest); return }
      if (f.phase === 'notice') {
        f.yaw = turn(f.yaw, angleTo(f, target), dt * 4)
        if (done) this.crack(g, Math.max(S.least, S.warn * w), { left: g.angry && g.level > 4 ? 1 : 0, read: d.way })
        return
      }
      if (f.phase === 'blink') { if (done) g.go('still', S.stare, 'stare', { ...d, at: null }); return }
      if (f.phase === 'warn') {
        const inside = d.atMe && g.offLane(me) < S.side
        if (inside) d.inLane = g.time
        if (!done) return
        g.emit('split', { from: d.from, yaw: d.yaw, run: d.run })
        if (inside) g.hurt('crack', d.read ? 'side' : null)
        else if (d.atMe) {
          g.dodged(g.time - d.inLane < 0.4 && d.inLane > 0)
          if (d.read) { if (g.sideOf(me) * d.read < 0) g.surprised('side') } else if (d.inLane > 0) g.mind.saw('side', g.sideOf(me) > 0 ? 1 : -1)
        }
        if (g.result) return
        if (g.form === 'quake' && !d.second) { g.emit('again', { act: 'still' }); return this.crack(g, Math.max(S.second, S.second * w), { left: d.left, second: true }) }
        return g.go('still', S.stare, 'stare', { left: d.left, atMe: d.atMe && g.target(me) === me, at: null })
      }
      // Its eyes are open, and so is its weak spot. Shooting is no moving.
      f.yaw = turn(f.yaw, angleTo(f, target), dt * 3)
      if (f.t < S.settle || d.grace > 0 || !d.at || d.breaks !== me.breaks) { d.at = { x: me.x, z: me.z }; d.breaks = me.breaks; d.grace = (d.grace || 0) - dt }
      if (d.atMe && target === me && dist(me, d.at) > S.drift) {
        g.emit('caught')
        g.hurt('still')
        if (!g.result) g.go('still', 0.7, 'open')
        return
      }
      if (!done) return
      if (d.atMe) g.dodged(false)
      if (g.form === 'gaze' && !d.twice) { g.emit('again', { act: 'still' }); return g.go('still', S.blink, 'blink', { ...d, twice: true }) }
      if (d.left > 0) return this.crack(g, Math.max(S.least, S.warn * w), { left: d.left - 1 })
      g.go('still', S.open * g.haste, 'open')
    },
  },
}
