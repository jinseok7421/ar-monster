// Time with the pet between fights. It lives on the real floor: a touch on the floor calls it there,
// rubbing it on the screen strokes it, and things thrown to it really land in the room.
import { angleTo, clamp, dist, smooth, turn, wrap } from '../game/math.js'
import { play, setThroat } from '../view/sound.js'
import { count } from '../game/trail.js'
import { bodyKey } from '../game/evolved.js'
import { temper } from '../game/temper.js'
import { bodySize } from '../game/tricks.js'
import { knownTreat, likes, nearer, STUNTS, stunts, TIES, tieOf, TREATS } from '../game/close.js'
import { brings, choose, FAR, GIFTS, PLACES, put, shown } from '../game/box.js'
import { FLAT } from '../view/gifts.js'
import { withEnd } from '../words.js'
import { Guest } from './guest.js'

const REACH = 0.3 // distance at which it can pick something up with its mouth
const nameOf = (beast, pet) => beast.kind.variants[pet.variant].name
const JOYS = ['stroke', 'food', 'ball']

export class CareMode {
  constructor(game, { beast, pet, at }) {
    Object.assign(this, { game, beast, pet })
    this.at = { x: at.x, z: at.z, yaw: at.yaw ?? 0, speed: 0, act: 'happy', phase: '', t: 0, length: 1.6, calm: true, fond: true }
    this.goal = null // {x, z, why}
    this.thing = null // {kind, mesh, x, y, z, vx, vy, vz, state}
    this.joys = new Set()
    this.rub = 0
    this.smiling = 0
    this.still = 0
    this.time = 0
    this.steps = 0
    this.tray = null // what the row of buttons is open at: 'food' or 'stunt'
    this.stunt = null // {id, t, ...}: what it was asked to show
    this.hush = 1.8 // before it says that the two have come closer
    if (tieOf(pet) >= 2) { const me = game.body, d = dist(this.at, me) || 1, k = Math.max(0, d - 0.95) / d; this.goal = { x: this.at.x + (me.x - this.at.x) * k, z: this.at.z + (me.z - this.at.z) * k, why: 'greet' }; this.at.length = 0.7 } // a friend comes running
    if (brings(pet) && !game.evolving) { // it has something in its mouth
      const id = choose(game.save, pet), mesh = game.effects.makeGift(id), me = game.body, d = dist(this.at, me) || 1, k = Math.max(0, d - 1.55) / d
      this.gift = { id, mesh, state: 'held', t: 0, x: 0, y: 0, z: 0 }
      this.goal = { x: this.at.x + (me.x - this.at.x) * k, z: this.at.z + (me.z - this.at.z) * k, why: 'bring' }; this.at.length = 0.7
      game.stage.world.add(mesh)
    }
    // What was taken out of the box stands about, where it stood last time.
    const c = Math.cos(this.at.yaw), n = Math.sin(this.at.yaw)
    this.room = { x: at.x, z: at.z, c, n }
    this.keepsakes = shown(game.save).map((id) => { const [x, z] = game.save.box[id].at, mesh = game.effects.makeGift(id), k = { id, mesh, x: at.x + x * c + z * n, z: at.z - x * n + z * c, up: 0, t: 0 }; mesh.rotation.order = 'YXZ'; mesh.rotation.set(FLAT.has(id) ? -1.15 : 0, this.at.yaw, 0); game.stage.world.add(mesh); return k })
    this.temper = temper(pet); this.nap = this.again = this.gaze = 0; this.shied = false
    this.guest = null; this.guestIn = 6 // seconds until another pet may drop by
    beast.root.visible = true
    setThroat(beast.kind)
    this.back = beast.kind.shape.find((s) => s.joint === 'spine')
    this.reach = beast.kind.floats ? 1.15 : 1 // broader than long
    game.stage.world.add(beast.root)
    game.hud.crosshair('off')
    play('chirp', { ...this.at, y: 0.3 })
    this.buttons()
    this.told()
    this.view = document.getElementById('view')
    this.onMove = (e) => { if (e.buttons && (game.finger == null || e.pointerId === game.finger)) this.stroke(e) }
    this.view.addEventListener('pointermove', this.onMove)
  }

  buttons() {
    const { hud } = this.game, off = !!this.thing || !!this.change || !!this.stunt || this.carrying, can = stunts(this.pet), shut = { text: '닫기', id: 'shut', icon: 'back', do: () => { this.tray = null; this.buttons() } }
    if (off) this.tray = null
    if (this.tray === 'food') return hud.buttons([...Object.entries(TREATS).map(([id, name]) => ({ text: name, id: `treat-${id}`, icon: id, do: () => this.give('food', id) })), shut])
    if (this.tray === 'stunt') return hud.buttons([...can.map((id) => ({ text: STUNTS[id].name, id: `stunt-${id}`, icon: { spin: 'swap', mirror: 'mirror', jump: 'jump', dance: 'note' }[id], do: () => this.show(id) })), shut])
    this.next ||= this.change ? null : this.game.nextBody() // the body it may change into, once it is here
    hud.buttons([
      ...(this.next && !this.change ? [{ text: '진화', id: 'evolve', icon: 'evolve', off, main: true, do: () => this.evolve() }] : []),
      { text: '먹이', id: 'food', icon: 'food', off, do: () => { const best = knownTreat(this.game.save, this.pet.species); if (best) this.give('food', best); else if (!this.game.body.resting) { this.tray = 'food'; this.buttons() } else this.game.body.wake() } },
      { text: '공', id: 'ball', icon: 'ball', off, do: () => this.give('ball') },
      ...(can.length ? [{ text: '재주', id: 'stunt', icon: 'stunt', off, do: () => { this.tray = 'stunt'; this.buttons() } }] : []),
      ...(this.game.canPhoto && !this.next ? [{ text: '사진', id: 'photo', icon: 'photo', off: off || this.smiling > 0, do: () => this.smile() }] : []),
      { text: '싸우러', id: 'leave', icon: 'fight', main: !this.next, do: () => this.game.careOver() },
    ])
  }

  // ---- what it has brought ------------------------------------------------------
  get carrying() { return this.gift?.state === 'held' }
  // Laid down between the two. It is in the box from here on, whether it is picked up or not.
  lay() {
    const g = this.gift, a = this.at, { body, effects } = this.game, d = dist(a, body) || 1
    Object.assign(g, { state: 'laid', t: 0, x: a.x + (body.x - a.x) / d * 0.34, z: a.z + (body.z - a.z) / d * 0.34, from: { x: g.x, y: g.y, z: g.z }, yaw: angleTo(a, body) })
    g.first = put(this.game.save, this.pet, g.id); this.game.keep()
    effects.ring({ x: g.x, y: 0.02, z: g.z }, 0xffd36b, 0.4, 0.6); play('knot')
    this.act('happy', 1.4); this.buttons()
  }
  moveGift(dt) {
    const g = this.gift, { effects, body } = this.game, m = g.mesh
    g.t += dt
    if (g.state === 'held') { const o = this.beast.mouth(this.game.stage.world), out = 0.03; Object.assign(g, { x: o.x + Math.sin(this.at.yaw) * out, y: o.y - 0.03, z: o.z + Math.cos(this.at.yaw) * out }); m.rotation.set(0, this.at.yaw, 0); m.scale.setScalar(0.85) } // before its mouth, not inside its head
    else if (g.state === 'laid') {
      const k = smooth(clamp(g.t / 0.35, 0, 1)), flat = FLAT.has(g.id), rest = flat ? 0.04 : -m.geometry.boundingBox.min.y * m.scale.x
      g.y = g.from.y + (rest - g.from.y) * k
      m.scale.setScalar(0.85 + 0.45 * k); m.rotation.order = 'YXZ'; m.rotation.set(flat ? -1.15 * k : 0, g.yaw, 0)
      m.position.set(g.from.x + (g.x - g.from.x) * k, g.y, g.from.z + (g.z - g.from.z) * k)
      if (Math.floor(g.t / 0.7) !== Math.floor((g.t - dt) / 0.7)) effects.burst({ x: g.x, y: 0.08, z: g.z }, { count: 5, colour: 0xffe08a, speed: 0.35, size: 0.03, life: 0.8, fall: -0.3 })
      return
    } else { // up to the player, turning
      const k = clamp(g.t / 0.9, 0, 1), up = smooth(k), look = this.game.stage.look()
      m.rotation.set(0.15, angleTo(g, body) + (1 - up) * 5, 0)
      g.fly = { x: g.x + (body.x + look.x * 0.72 - g.x) * up, y: g.y + (body.y + look.y * 0.72 - 0.05 - g.y) * up, z: g.z + (body.z + look.z * 0.72 - g.z) * up }
      m.position.set(g.fly.x, g.fly.y, g.fly.z); m.scale.setScalar(g.t > 2.3 ? Math.max(0.01, 1.3 - (g.t - 2.3) * 5) : 1.3)
      if (g.t > 2.55) { this.dropGift(); this.hush = Math.max(this.hush, 1.6) }
      return
    }
    m.position.set(g.x, g.y, g.z)
  }
  // ---- what stands in the room ----------------------------------------------------
  // The one under the finger; not through the pet.
  keepsake(e) {
    const { from, dir } = this.line(e), pet = this.gap(e) < 0.3 * this.beast.root.scale.x ? dist(this.at, from) : 99, other = this.guest && this.guest.gap(e) < 0.3 * this.guest.size ? dist(this.guest.at, from) : 99; let best = null, least = 0.13
    for (const k of this.keepsakes) { const to = { x: k.x - from.x, y: 0.06 - from.y, z: k.z - from.z }, along = to.x * dir.x + to.y * dir.y + to.z * dir.z, off = Math.hypot(to.x - dir.x * along, to.y - dir.y * along, to.z - dir.z * along); if (along > 0 && off < least && Math.hypot(to.x, to.z) < Math.min(pet, other)) { best = k; least = off } }
    return best
  }
  drag(e) {
    const { from, dir } = this.line(e), k = this.dragged, slope = Math.max(0.12, -dir.y), t = from.y / slope, far = Math.hypot(dir.x, dir.z) * t || 1, r = clamp(far, 0.35, 3) / far, { x, z, c, n } = this.room
    const dx = from.x + dir.x * t * r - x, dz = from.z + dir.z * t * r - z, at = [dx * c - dz * n, dx * n + dz * c].map((v) => clamp(v, -FAR, FAR))
    if (this.goal?.at === k) this.goal = null
    k.moved = true; k.spot = at.map((v) => Math.round(v * 100) / 100); k.x = x + at[0] * c + at[1] * n; k.z = z - at[0] * n + at[1] * c
  }
  // The finger is lifted: a thing that was moved stays there, and one that was only touched is shown to the pet.
  release() {
    const k = this.dragged; this.dragged = null
    if (!k) return
    const { save, effects } = this.game
    effects.ring({ x: k.x, y: 0.02, z: k.z }, 0xffd36b, 0.3, 0.4); play('tap')
    if (k.moved) { k.moved = false; if (save.box[k.id]) save.box[k.id].at = k.spot; save.seen['moved-gift'] = true; this.game.keep() } else this.visit(k)
  }
  cancel() { this.finger = null; const k = this.dragged; if (k?.moved) this.release(); else this.dragged = null }
  visit(k, own = false) {
    if (this.thing || this.change || this.stunt || this.carrying || this.smiling > 0) return
    const a = this.at, d = dist(a, k) || 1, stop = 0.3 * this.beast.root.scale.x + 0.1, m = Math.max(0, d - stop) / d
    this.goal = { x: a.x + (k.x - a.x) * m, z: a.z + (k.z - a.z) * m, why: 'look', at: k, own }
  }
  moveKeepsakes(dt) {
    for (const k of this.keepsakes) {
      k.t += dt; k.up += ((this.dragged === k ? 0.1 : 0) - k.up) * Math.min(1, dt * 12)
      const m = k.mesh, s = 1.5 * smooth(clamp(k.t / 0.5 - 0.2, 0.01, 1)); m.scale.setScalar(s)
      m.position.set(k.x, (FLAT.has(k.id) ? 0.045 : -m.geometry.boundingBox.min.y * s) + k.up, k.z)
      if (GIFTS[k.id].rare && Math.floor(k.t / 1.1) !== Math.floor((k.t - dt) / 1.1)) this.game.effects.burst({ x: k.x, y: 0.1, z: k.z }, { count: 2, colour: 0xffe08a, speed: 0.2, size: 0.025, life: 0.9, fall: -0.25, spread: 0.1 })
    }
  }
  pickUp() {
    const g = this.gift, { hud } = this.game, one = GIFTS[g.id]
    g.state = 'picked'; g.t = 0
    hud.call(one.name, one.text, 'good', 3)
    play('bond'); this.love(3)
    this.hush = 3.4
  }
  dropGift() { const m = this.gift?.mesh; this.gift = null; if (m) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose() } }

  // Turns to the player and is pleased; then the picture is taken.
  smile() {
    if (this.game.body.resting) return this.game.body.wake()
    if (this.thing || this.change || this.stunt || this.carrying || this.smiling > 0) return
    this.goal = null
    this.act('happy', 1.4)
    this.smiling = 0.75
    this.guest?.cheer()
    play('chirp', { ...this.at, y: 0.3 })
    this.buttons()
  }

  // It stands still, light gathers in it, and out of the light comes another body in the same place.
  evolve() {
    const { game } = this
    if (game.body.resting) return game.body.wake()
    if (this.thing || this.change || this.stunt || this.carrying || !this.next) return
    this.change = { t: 0, rings: 0 }
    this.goal = null
    this.act('happy', 9)
    game.changed(this.pet) // kept from this moment, whatever happens to the page
    this.buttons()
    play('gathered'); play('song', { ...this.at, y: 0.5 })
  }
  changing(dt) {
    const c = this.change, { effects, hud } = this.game, at = { x: this.at.x, y: 0.5, z: this.at.z }, tone = this.beast.glowColour
    c.t += dt
    if (!c.done) {
      this.at.yaw = turn(this.at.yaw, angleTo(this.at, this.game.body), dt * 5)
      this.beast.flash = Math.min(1.6, c.t * 0.9)
      if (c.t > c.rings * 0.45) { c.rings++; effects.ring(at, tone, 0.6 + c.rings * 0.25); effects.burst(at, { count: 14, colour: tone, speed: 0.6, size: 0.05, life: 1, fall: -0.4 }); play('knot') }
      if (c.t > 2.1) {
        const old = this.beast, now = this.next
        c.done = true; this.next = null; this.beast = now
        now.root.scale.setScalar(old.root.scale.x * 0.92); now.sizeAim = bodySize(this.pet); now.flash = 1.6
        old.dispose()
        this.back = now.kind.shape.find((s) => s.joint === 'spine')
        setThroat(now.kind)
        hud.white(this.game.set?.calm ? 0.25 : 0.7)
        effects.ring(at, tone, 2.4); effects.burst(at, { count: 90, colour: tone, speed: 2.4, size: 0.07, life: 1.2, fall: -0.1 }); effects.dust(at, 20)
        play('burst', at); play('bond'); play('roar', at)
        this.act('happy', 2.6)
      }
    } else if (c.t > 2.6 && !c.said) { c.said = true; hud.call(nameOf(this.beast, this.pet), '본모습이 깨어났어요', 'power', 3) }
    else if (c.t > 4.6) { this.change = null; this.buttons() }
  }

  // Height of its back.
  middleOf(beast, back) { return beast.kind.floats ? beast.partAt(back, this.game.stage.world).y : back.y * 0.85 * beast.root.scale.x }
  get middle() { return this.middleOf(this.beast, this.back) }

  // ---- what the player does ---------------------------------------------------

  line(e) { return { from: this.game.body, dir: this.game.stage.through(e.clientX, e.clientY) } }

  // How far the finger is from the pet, in metres, at the pet's distance.
  gap(e, who = this) {
    const { from, dir } = this.line(e)
    const to = { x: who.at.x - from.x, y: who.middle - from.y, z: who.at.z - from.z }
    const along = to.x * dir.x + to.y * dir.y + to.z * dir.z
    return along < 0 ? 9 : Math.hypot(to.x - dir.x * along, to.y - dir.y * along, to.z - dir.z * along)
  }

  stroke(e) {
    if (this.dragged) { if (!this.finger || Math.hypot(e.clientX - this.finger.x, e.clientY - this.finger.y) > 8 || this.dragged.moved) this.drag(e); return }
    const moved = this.finger ? Math.hypot(e.clientX - this.finger.x, e.clientY - this.finger.y) : 0
    this.finger = { x: e.clientX, y: e.clientY }
    if (this.change || this.stunt || this.carrying || !this.game.body.steady) return
    const own = this.gap(e) / (this.reach * this.beast.root.scale.x), its = this.guest ? this.guest.gap(e) / (1.1 * this.guest.size) : 9
    if (its < 0.42 && its < own) return this.guest.stroked(Math.min(moved, 60))
    if (own > 0.42) return
    if (this.thing && this.thing.state !== 'rest') return
    this.rub = Math.min(1.2, this.rub + Math.min(moved, 60) / 130)
    if (this.rub > 0.35 && this.at.act !== 'stroked') { this.act('stroked', 3); play('purr', { ...this.at, y: 0.3 }) }
    this.strokedAt = this.time
  }

  tap(e) {
    if (this.dragged && e && e.pointerId !== this.game.finger) return // a second finger while one holds something
    this.cancel()
    if (!e || !this.game.body.steady || this.thing || this.change || this.stunt) return
    if (this.carrying) return
    if (this.gift?.state === 'laid') {
      const { from, dir } = this.line(e), g = this.gift, to = { x: g.x - from.x, y: 0.05 - from.y, z: g.z - from.z }, along = to.x * dir.x + to.y * dir.y + to.z * dir.z
      if (along > 0 && Math.hypot(to.x - dir.x * along, to.y - dir.y * along, to.z - dir.z * along) < 0.2) return this.pickUp()
    }
    if ((this.dragged = this.keepsake(e))) { this.finger = { x: e.clientX, y: e.clientY }; return }
    if (this.guest && this.guest.gap(e) < 0.4 * this.guest.size) return
    if (this.gap(e) < 0.4 * this.beast.root.scale.x) return // a touch on the pet itself: the stroking takes care of it
    const { from, dir } = this.line(e)
    if (dir.y > -0.1) return
    const t = from.y / -dir.y
    const p = { x: from.x + dir.x * t, z: from.z + dir.z * t }
    if (Math.hypot(dir.x, dir.z) * t > 4) return
    this.goal = { ...p, why: 'called' }
    this.game.effects.ring(p, 0xffa63d, 0.45, 0.5)
    play('tap')
  }

  give(kind, treat = 'peach') {
    const { stage, body, effects } = this.game
    if (body.resting) return body.wake() // back from another page: the first touch only goes on
    if (this.thing || this.change || this.stunt || this.carrying || !body.steady) return
    this.tray = null
    const d = stage.look(), flat = Math.hypot(d.x, d.z) || 1
    const from = { x: body.x + d.x * 0.4, y: body.y - 0.25, z: body.z + d.z * 0.4 }
    // Lands where the player looks, between one and three metres away.
    const ahead = stage.floorAhead(body), far = clamp(ahead ? ahead.distance : 3, 1, 3), fly = 0.55 + far * 0.12
    const to = { x: body.x + (d.x / flat) * far, z: body.z + (d.z / flat) * far }
    const mesh = kind === 'food' ? effects.makeFood(treat) : effects.makeBall()
    this.thing = { kind, treat, mesh, ...from, vx: (to.x - from.x) / fly, vz: (to.z - from.z) / fly, vy: (4.9 * fly * fly - from.y) / fly, state: 'air', bounces: 0 }
    stage.world.add(mesh)
    play('throw', from)
    this.buttons()
  }

  // Something it has learned with the player, shown when asked for.
  show(id) {
    if (this.game.body.resting) return this.game.body.wake()
    if (this.thing || this.change || this.stunt || this.carrying || this.smiling > 0) return
    this.tray = null; this.goal = null
    this.stunt = { id, t: 0, yaw: null, beats: 0, done: new Set() }
    this.act('idle', 1)
    play('chirp', { ...this.at, y: 0.3 })
    this.buttons()
  }
  // The rounds end where they began: with its face to the player.
  round(from, k) { this.at.yaw = from + smooth(clamp(k, 0, 1)) * Math.PI * 4 }
  perform(dt) {
    const s = this.stunt, a = this.at, { body, effects } = this.game, tone = this.beast.glowColour, floor = { x: a.x, y: 0.02, z: a.z }
    this.still = 0
    if (s.yaw === null) { // turns to the player first
      a.yaw = turn(a.yaw, angleTo(a, body), dt * 7)
      if (Math.abs(wrap(angleTo(a, body) - a.yaw)) > 0.12) return
      s.yaw = a.yaw; s.high = body.y - body.bump
    }
    s.t += dt
    if (s.id === 'spin') {
      this.round(s.yaw, s.t / 1.5); a.speed = s.t < 1.5 ? 0.6 : 0
      if (s.t > 1.6) this.applause()
    } else if (s.id === 'jump') { // three, each higher; what goes up takes as long as it really would
      let left = s.t - 0.2, n = 0
      for (const high of [0.16, 0.32, 0.55]) {
        const fly = 2 * Math.sqrt((2 * high) / 9.8)
        if (left < 0) break
        n++
        if (left < fly) { a.y = 4.9 * left * (fly - left); if (a.act !== 'leap') { this.act('leap', fly); play(this.beast.kind.floats ? 'flap' : 'throw', { ...a, y: 0.2 }) } left = -1; break }
        if (s.beats < n) { s.beats = n; a.y = 0; this.act('idle', 1); effects.dust(a, 4 + n * 4, 0.2); effects.ring(floor, tone, 0.3 + n * 0.15, 0.4); play('step', { x: a.x, y: 0, z: a.z }) }
        left -= fly + 0.26
      }
      if (s.beats === 3 && left > 0) { a.y = 0; this.applause() }
    } else if (s.id === 'mirror') this.copy(s, body)
    else { // dance: from side to side, a round, and a last note
      const beat = Math.floor(s.t / 0.5)
      if (beat > s.beats && s.t < 6.2) { s.beats = beat; if (beat % 2) this.love(1, '♪', 'doze'); if (beat % 4 === 1) { effects.ring(floor, tone, 0.7, 0.6); play('song', { ...a, y: 0.4 }) } else play('step', { x: a.x, y: 0, z: a.z }) }
      if (s.t < 3.4) { if (a.act !== 'happy') this.act('happy', 9); a.lean = Math.sin((s.t / 0.5) * Math.PI) * 0.22 }
      else if (s.t < 4.9) { a.lean = 0; if (a.act !== 'idle') this.act('idle', 1); a.speed = 0.6; this.round(s.yaw, (s.t - 3.4) / 1.5) }
      else if (a.act !== 'sing') { this.act('sing', 1.6); effects.burst({ x: a.x, y: this.middle, z: a.z }, { count: 40, colour: tone, speed: 1.4, size: 0.05, life: 1.1, fall: -0.2 }) }
      if (s.t > 6.4) this.applause()
    }
  }
  // It does what the player does: down, up on its toes, and over to one side. Three things to try, and as long as one likes.
  copy(s, body) {
    const a = this.at, up = body.y - body.bump - s.high, tilt = clamp(body.roll || 0, -0.55, 0.55), low = up < -0.2, high = up > 0.14
    a.yaw = turn(a.yaw, angleTo(a, body), 0.1)
    a.lean = Math.abs(tilt) > 0.09 ? -tilt : 0 // a mirror: to the side that is the same on the screen
    if (low) { if (a.act !== 'sit') this.act('sit', 60) } else if (high) { if (a.act !== 'hop' || a.t >= a.length) this.act('hop', 0.55) } else if (a.act !== 'idle' && (a.act !== 'hop' || a.t >= a.length)) this.act('idle', 1)
    for (const [what, now] of [['low', low], ['high', high], ['tilt', Math.abs(tilt) > 0.18]]) if (now && !s.done.has(what)) { s.done.add(what); this.love(2); play('knot') }
    if (s.done.size === 3 && !s.all) s.all = s.t
    if (s.t > 20 || (s.all && s.t > s.all + 1.6)) this.applause()
  }
  applause() {
    const { id } = this.stunt
    this.guest?.cheer()
    this.stunt = null
    Object.assign(this.at, { lean: 0, y: 0, speed: 0 })
    this.act('happy', 1.4)
    this.joy(`stunt-${id}`)
    this.buttons()
  }

  // The two have come closer since it was last said. Said once, with what it has learned meanwhile.
  closer() {
    const { hud, effects } = this.game, { pet, at } = this, tie = tieOf(pet), fresh = stunts(pet).slice(pet.told ? stunts({ close: TIES[Math.min(pet.told, 4)].from }).length : 0)
    pet.told = tie
    this.game.keep()
    hud.call('더 가까워졌어요', `${TIES[tie].name} · 새 재주: ${fresh.map((s) => STUNTS[s].name).join(', ')}`, 'power', 3.2)
    effects.ring({ x: at.x, y: 0.3, z: at.z }, 0xff8fa6, 1.2)
    this.act('happy', 1.8)
    this.love(6)
    play('bond')
    this.told(); this.buttons()
  }

  // ---- what the pet does -------------------------------------------------------

  act(act, length) { Object.assign(this.at, { act, length, t: 0 }) }

  walk(dt, to, speed, stop) {
    const a = this.at, d = dist(a, to)
    if (d > 0.02) a.yaw = turn(a.yaw, angleTo(a, to), dt * 6) // right on it there is no way to face
    const facing = Math.abs(wrap(angleTo(a, to) - a.yaw)) < 0.9
    if (d <= stop + 0.004) { a.speed = 0; return true } // rounding may leave a hair of the way
    const s = facing ? Math.min(d - stop, speed * dt) : 0
    a.x += Math.sin(angleTo(a, to)) * s; a.z += Math.cos(angleTo(a, to)) * s
    a.speed = s / Math.max(dt, 1e-4)
    return false
  }

  told() { this.game.hud.mood(this.pet.name || nameOf(this.beast, this.pet), this.pet.mood || 0, TIES[tieOf(this.pet)].name) }

  // Hearts over its head, or whatever it feels.
  // They rise from the top of its head, one after another: started lower they lay over its face.
  love(n = 1, sign = '♥', kind = 'love', who = this) { const { stage, hud } = this.game, k = who.beast.kind, at = stage.onScreen(who.at, (k.tall || 0.75) * who.beast.root.scale.x + (who.at.y || 0)); if (!at) return; if (at.y > 0.62 && at.y < 2) at.y = 0.62; for (let i = 0; i < n; i++) hud.float(at, sign, kind, i * 0.13) }

  joy(kind) {
    const { hud, effects } = this.game, { pet, at } = this
    effects.burst({ x: at.x, y: this.middle + 0.15, z: at.z }, { count: 16, colour: 0xffb04d, speed: 0.7, size: 0.045, life: 0.9, fall: -0.3 })
    this.love(3)
    if (this.joys.has(kind)) return
    this.joys.add(kind)
    if (pet.mood === 2) count(this.game.save, 'care') // only when it gets there, not when it is there already
    if ((pet.mood || 0) < 3) nearer(pet)
    pet.mood = Math.min(3, (pet.mood || 0) + 1)
    this.hush = Math.max(this.hush, pet.mood >= 3 ? 2.6 : 1.2)
    this.game.keep(); this.told()
    if (pet.mood >= 3) { hud.call('기분이 최고예요', '다음 싸움은 기술이 준비된 채로 시작해요', 'good', 2.4); play('bond') }
    else { hud.mark(JOYS.length - pet.mood > 0 ? `기분 ${pet.mood} / 3` : '', '#ffb04d'); play('chirp', { ...at, y: 0.3 }) }
  }

  // ---- another pet drops by ------------------------------------------------------
  // Nothing is asked of it just now.
  get free() { return !this.thing && !this.change && !this.stunt && !this.tray && !this.carrying && !(this.smiling > 0) && !this.goal && !this.dragged && !this.game.evolving && this.at.act !== 'stroked' }
  // The other one has come up to it, or they have had their fun.
  welcome(from) { if (!this.free) return; this.still = 0; this.at.yaw = turn(this.at.yaw, angleTo(this.at, from), 1); this.act('happy', 1.2); this.love(1) }
  expect(dt) {
    if (this.guest || this.guestIn === null || !this.free || this.gift) return
    if ((this.guestIn -= dt) > 0) return
    const pet = this.coming ||= this.game.guestPet(this.pet)
    if (!pet) { this.guestIn = null; return }
    if (!this.waited) { // over the net first, and then made ready out of sight
      this.guestIn = 0.7
      if (this.asking || (this.waited = this.game.guestBody(pet))) return
      this.asking = true
      this.game.fetchBody(bodyKey(pet)).then(() => { this.asking = false; if (!this.game.models[bodyKey(pet)]) { this.coming = null; this.guestIn = 40 } }) // no signal: another one, later
      return
    }
    if (this.game.stage.queue.length && this.guestIn > -4) return
    this.guest = new Guest(this, { pet, beast: this.waited }); this.waited = null; this.guestIn = null
  }

  update(dt) {
    const { game, at, beast } = this
    const { body, hud, stage, effects } = game
    if (body.steady) {
      this.time += dt
      at.t += dt
      at.speed = 0
      this.rub = Math.max(0, this.rub - dt * 0.8)
      this.moveThing(dt)
      if (this.gift) this.moveGift(dt)
      this.moveKeepsakes(dt)
      this.expect(dt)
      if (this.change) this.changing(dt)
      else if (this.smiling > 0) {
        at.yaw = turn(at.yaw, angleTo(at, body), dt * 7)
        this.still = 0
        if ((this.smiling -= dt) <= 0) { this.buttons(); game.photo() }
      } else if (this.stunt) this.perform(dt)
      else if (!this.withThing(dt)) {
        if ((this.hush -= dt) <= 0 && this.goal?.why !== 'greet' && !this.carrying && !(this.gift && this.gift.t < 12) && tieOf(this.pet) > (this.pet.told || 0)) this.closer()
        this.idle(dt, body)
      }
      this.steps += at.speed * dt
      if (this.steps > (beast.kind.floats ? 0.6 : 0.2)) { this.steps = 0; play(beast.kind.floats ? 'flap' : 'step', { x: at.x, y: 0, z: at.z }) }
      this.guide()
    }
    if (this.guest) { if (body.steady) this.guest.update(dt); else this.guest.beast.update(0, this.guest.at, body) }
    beast.update(body.steady ? dt : 0, at, this.thing && this.thing.state !== 'held' ? this.thing : body)
    effects.update(dt, null, body)
    stage.lightAt(at)
    hud.arrow(body.steady ? stage.onScreen(at, beast.kind.floats ? this.middle : 0.25) : null)
  }

  guide() {
    const { hud } = this.game
    if (this.change) hud.guide('')
    else if (this.game.evolving && this.next) hud.guide('아래의 진화를 눌러 주세요', '빛 속에서 몸이 바뀌어요')
    else if (this.carrying) hud.guide('무언가 물고 왔어요', '가까이 올 때까지 기다려 주세요')
    else if (this.gift?.state === 'laid' && !this.thing && !this.stunt && !this.tray) hud.guide('바닥의 선물을 눌러 주우세요', `${PLACES[GIFTS[this.gift.id].of].name}에서 찾았대요`)
    else if (this.gift?.state === 'picked') hud.guide('')
    else if (this.stunt?.id === 'mirror') hud.guide('내가 하는 대로 따라 해요', ['low', 'high', 'tilt'].filter((k) => !this.stunt.done.has(k)).map((k) => ({ low: '폰 낮추기', high: '높이 들기', tilt: '옆으로 기울이기' })[k]).join(' · '))
    else if (this.stunt || this.tray === 'stunt') hud.guide('')
    else if (this.tray === 'food') hud.guide('무엇을 가장 좋아할까요?', '하나씩 줘 보세요')
    else if (this.thing?.state === 'rest') hud.guide('')
    else if (!this.joys.has('stroke')) hud.guide('손가락으로 쓰다듬어 보세요', '바닥을 누르면 그리로 와요')
    else if (!this.thing && this.keepsakes.length && !this.game.save.seen['moved-gift']) hud.guide('놓아둔 선물은 끌어서 옮겨요', '살짝 누르면 펫이 보러 가요')
    else if (!this.thing && this.joys.size === 1 && this.joys.has('stroke') && (this.game.save.pets[this.game.save.active]?.mood || 0) < 3) hud.guide('먹이와 공도 줘 보세요', '기분이 최고면 다음 싸움이 쉬워져요')
    else hud.guide('')
  }

  idle(dt, me) {
    const a = this.at
    if (a.act === 'stroked') {
      this.nap = this.again = this.gaze = 0
      if (this.time - (this.strokedAt || 0) > 0.8) this.act('sit', 5)
      else if (a.t > 1.6 && !this.joys.has('stroke')) this.joy('stroke')
      if (a.t > 1.7 && Math.floor(a.t / 1.7) !== Math.floor((a.t - dt) / 1.7)) { play('purr', { ...a, y: 0.3 }); this.love() }
      return
    }
    if (['happy', 'eat', 'hop', 'sing', 'taunt'].includes(a.act) && a.t < a.length) return
    if (this.goal) {
      const { own } = this.goal
      if (a.act !== 'idle') this.act('idle', 1)
      if (this.goal.why === 'stroll') {
        const g = this.goal
        if (me.duck > 0.25 || dist(a, me) > 2.6) this.goal = null // wanted, or left behind
        else if (this.walk(dt, g, g.fast ? 1.75 : 1.1 * this.temper.pace, 0.06)) { if (g.rest.length) Object.assign(g, g.rest.shift()); else { this.goal = null; g.then?.() } }
        this.still += dt
        return
      }
      if (this.walk(dt, this.goal, ['greet', 'bring'].includes(this.goal.why) ? 1.8 : 1.3, 0.06)) { if (this.goal.why === 'bring') { a.yaw = turn(a.yaw, angleTo(a, me), dt * 7); if (Math.abs(wrap(angleTo(a, me) - a.yaw)) < 0.3) { this.goal = null; this.lay() } return } if (this.goal.why === 'look') { // bends down to it; what it brought itself makes it proud
        const k = this.goal.at; a.yaw = turn(a.yaw, angleTo(a, k), dt * 7); if (Math.abs(wrap(angleTo(a, k) - a.yaw)) > 0.2) return
        this.goal = null; this.act('eat', 1.1); play('chirp', { ...a, y: 0.2 }); if (this.game.save.box[k.id]?.by === this.pet.name) this.love(2); else this.love(1, '♪', 'doze'); return
      }
      if (this.goal.why === 'greet') { this.goal = null; this.act('happy', 1.3); this.love(3); play('chirp', { ...a, y: 0.3 }); return } this.goal = null; this.act('sit', 6); play('chirp', { ...a, y: 0.3 }) }
      if (own) this.still += dt; else this.still = 0 // a stroll of its own does not keep it awake
      return
    }
    if (this.guest?.leads(dt)) return
    const d = dist(a, me)
    this.still += dt
    // It keeps near the player: comes along when they walk off, comes right up when they crouch.
    const wish = me.duck > 0.25 ? 0.62 : null
    if ((wish && d > wish + 0.12) || d > 2.6) {
      if (a.act !== 'idle') this.act('idle', 1)
      this.still = 0
      this.walk(dt, me, d > 2.6 ? 1.6 : 0.8, wish ?? 1.3)
      return
    }
    if (this.nap > 0) { // nods off for a moment
      if (a.act !== 'sleep') this.act('sleep', 9)
      if ((this.nap -= dt) <= 0) this.act('sit', 60)
      return
    }
    if (this.again > 0) { this.again--; this.act('hop', 0.6); return }
    if (this.gaze > 0) this.gaze -= dt // looks to one side, then to the other
    a.yaw = turn(a.yaw, angleTo(a, me) + (this.gaze > 1.4 ? 0.95 : this.gaze > 0 ? -0.95 : 0), dt * (this.gaze > 0 ? 3 : 2))
    const T = this.temper
    if (T.does.includes('peek') && !this.shied && d < 0.95 && !(me.duck > 0.25) && tieOf(this.pet) < 3) { // too near all at once; it comes back by itself
      this.shied = true; this.whim = 2.2; this.soon = 'near'
      return this.stroll([this.off(angleTo(me, a), 0.55)], () => this.act('sit', 60))
    }
    if (this.still > Math.min(4, T.whim[0] + 1) && this.still < T.sleep - 1 && (this.whim = (this.whim ?? T.whim[0]) - dt) < 0) { // does something of its own accord
      this.whim = T.whim[0] + Math.random() * T.whim[1]
      const what = this.soon || T.does[Math.floor(Math.random() * T.does.length)], due = !!this.soon; this.soon = null
      return this.whims(what, me, due)
    }
    if (a.act === 'sleep' && Math.floor(a.t / 1.9) !== Math.floor((a.t - dt) / 1.9)) this.love(1, 'z', 'doze')
    if (this.still > T.sleep) { if (a.act !== 'sleep') this.act('sleep', 60) } else if (this.still > 2.5) { if (a.act !== 'sit') this.act('sit', 60) } else if (a.act !== 'idle') this.act('idle', 1)
  }

  // ---- what it does unasked, by its temper ----------------------------------------
  // A place this far off in that direction.
  off(way, far, from = this.at) { return { x: from.x + Math.sin(way) * far, z: from.z + Math.cos(way) * far } }
  // Goes from place to place, all of them where the player can see them and not at their feet.
  stroll(places, then, fast = false) {
    const me = this.game.body, fit = (p) => { const d = dist(p, me) || 1, r = clamp(d, 0.62, 2.3) / d; return { x: me.x + (p.x - me.x) * r, z: me.z + (p.z - me.z) * r } }, [first, ...rest] = places.map(fit)
    this.goal = { ...first, rest, then, fast, why: 'stroll', own: true }
  }
  // due: what it had in mind already, so nothing it sees on the way comes in between.
  whims(what, me, due = false) {
    const a = this.at, way = angleTo(me, a), side = Math.random() < 0.5 ? 1 : -1, big = this.beast.root.scale.x, chirp = () => play('chirp', { ...a, y: 0.3 }), glad = () => { this.act('happy', 1.2); chirp() }
    const k = this.keepsakes.filter((o) => dist(o, me) < 2.4 && dist(o, a) > 0.4)
    if (k.length && (what === 'things' || (!due && Math.random() < 0.2))) return this.visit(k[Math.floor(Math.random() * k.length)], true)
    if (what === 'yawn') { this.nap = 2.4; this.love(1, 'z', 'doze') }
    else if (what === 'hops') { this.again = 1 + Math.floor(Math.random() * 2); this.act('hop', 0.6); chirp() }
    else if (what === 'lap') { // once round a spot beside it
      const r = 0.42 + 0.2 * big, mid = this.off(way + side * 1.57, r), from = angleTo(mid, a)
      this.stroll([1, 2, 3, 4, 5, 6].map((i) => this.off(from + side * i * 1.047, r, mid)), glad, true)
    } else if (what === 'dash') this.stroll([this.off(way + side * 1.57, 0.8), { x: a.x, z: a.z }], glad, true)
    else if (what === 'near' && dist(a, me) > 0.95) this.stroll([this.off(way, 0.75, me)], () => { this.act('happy', 1.2); this.love(1); chirp() })
    else if (what === 'near') { this.act('happy', 1.2); this.love(1) }
    else if (what === 'peek') { this.stroll([this.off(way + side * 0.7, 0.4)], () => this.act('sit', 60)); this.soon = 'near' }
    else if (what === 'sniff' || what === 'things') this.stroll([this.off(way + side * (0.6 + Math.random() * 1.6), 0.35 + Math.random() * 0.45)], () => { this.act('eat', 0.9); if (Math.random() < 0.4) this.love(1, '♪', 'doze') })
    else if (what === 'guard') this.gaze = 2.8
    else if (what === 'sway' || what === 'sing') { this.act('sing', what === 'sway' ? 2.6 : 1.8); this.love(what === 'sway' ? 2 : 1, '♪', 'doze') }
    else { this.act(what, { hop: 0.6, happy: 1.3, taunt: 1 }[what]); chirp() }
  }

  // Runs after what was thrown. Returns whether it is busy with it.
  withThing(dt) {
    const { thing: o, at: a, game } = this
    if (!o) return false
    this.goal = null
    this.still = 0
    if (a.act === 'eat' && a.t < a.length) { a.yaw = turn(a.yaw, angleTo(a, game.body), dt * 3); if (a.t > 0.55) o.mesh.visible = false; return true } // turns to the player as it chews
    if (o.state === 'air' || o.state === 'rest') {
      if (a.act !== 'idle') this.act('idle', 1)
      const mouth = REACH * this.beast.root.scale.x + 0.12
      if (o.kind === 'food') {
        // Goes behind it, so that it eats with its face to the player.
        const d = dist(game.body, o) || 1, behind = { x: o.x + (o.x - game.body.x) / d * mouth, z: o.z + (o.z - game.body.z) / d * mouth }
        if (!o.round && (!this.walk(dt, behind, 1.9, 0.08) || o.state !== 'rest')) return true
        o.round = true; a.speed = 0; a.yaw = turn(a.yaw, angleTo(a, o), dt * 7)
        if (Math.abs(wrap(angleTo(a, o) - a.yaw)) > 0.25 || o.y > 0.2) return true
        this.act('eat', 2.2)
        play('munch', { ...a, y: 0.2 })
        o.state = 'eaten'
      } else if (this.walk(dt, o, 1.9, mouth) && o.y <= 0.2) { o.state = 'held'; play('tap') }
      return true
    }
    if (o.state === 'eaten') {
      const { save, hud } = game, { species } = this.pet, best = likes(species) === o.treat, fresh = best && !knownTreat(save, species)
      if (fresh) { save.seen[`likes-${species}`] = true; nearer(this.pet, 2) } // found out: worth more than a meal
      this.clear(); this.act('happy', best ? 2 : 1.2); this.joy('food')
      if (best) { this.love(4); if (fresh) { game.keep(); hud.call('가장 좋아하는 먹이예요', `${withEnd(this.pet.name, '은', '는')} ${withEnd(TREATS[o.treat], '을', '를')} 가장 좋아해요`, 'good', 2.6); this.hush = 3 } }
      else if (!knownTreat(save, species) && this.pet.mood < 3) hud.call('맛있대요', '더 좋아하는 먹이가 따로 있는 것 같아요', '', 2)
      return true
    }
    // Brings the ball back and drops it at the player's feet.
    if (this.walk(dt, game.body, 1.5, 0.75)) { this.clear(); this.act('happy', 1.4); this.joy('ball'); game.effects.dust(a, 5, 0.1) }
    return true
  }

  moveThing(dt) {
    const o = this.thing
    if (!o) return
    if (o.state === 'air') {
      o.vy -= 9.8 * dt
      o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt
      const r = 0.045
      if (o.y < r) {
        o.y = r
        const hard = o.kind === 'ball' ? 0.58 : 0.25
        if (o.vy < -0.5) play('step', o)
        o.vy = -o.vy * hard; o.vx *= 0.62; o.vz *= 0.62
        if (++o.bounces > 6 || (Math.abs(o.vy) < 0.35 && Math.hypot(o.vx, o.vz) < 0.15)) { o.state = 'rest'; o.vx = o.vz = 0 }
      }
      o.mesh.rotation.x += dt * 9; o.mesh.rotation.z += dt * 5
    }
    if (o.state === 'held' || o.state === 'eaten') {
      const m = this.beast.mouth(this.game.stage.world)
      Object.assign(o, m)
      if (o.state === 'eaten') o.mesh.scale.setScalar(Math.max(0.01, 1 - this.at.t / 1.6))
    }
    o.mesh.position.set(o.x, o.y, o.z)
  }

  drop() {
    const mesh = this.thing?.mesh
    this.thing = null
    if (!mesh) return
    mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.map?.dispose(); mesh.material.dispose()
  }

  clear() {
    this.drop()
    this.buttons()
  }

  dispose() {
    this.cancel()
    this.view.removeEventListener('pointermove', this.onMove)
    this.drop()
    for (const { mesh: m } of this.keepsakes) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose() }
    if (this.carrying) { put(this.game.save, this.pet, this.gift.id); this.game.keep() } // left before it got here: it is in the box all the same
    this.dropGift()
    this.beast.dispose()
    ;(this.guest || this.waited)?.dispose()
    this.next?.dispose()
    const { hud } = this.game
    hud.buttons([]); hud.mood(null); hud.guide(''); hud.arrow(null)
  }
}
