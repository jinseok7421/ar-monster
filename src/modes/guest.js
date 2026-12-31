// Another of the player's pets drops by while one is resting: the two chase each other, look at things, sit side by side and sleep.
// It leads the games; the one that rests with the player only joins in while nobody asks anything else of it.
import { angleTo, dist, turn, wrap } from '../game/math.js'
import { play } from '../view/sound.js'
import { nearer } from '../game/close.js'
import { count } from '../game/trail.js'
import { temperOf } from '../game/temper.js'

const GAMES = ['chase', 'chase', 'beside', 'beside', 'sing', 'look'], FOND = { lively: 'chase', singer: 'sing', curious: 'look', sleepy: 'beside', cuddly: 'beside', shy: 'beside', proud: 'beside' }
export class Guest {
  constructor(care, { pet, beast }) {
    Object.assign(this, { care, pet, beast })
    const { game, at: a } = care, me = game.body, way = angleTo(me, a), side = Math.random() < 0.5 ? 1 : -1, off = this.room + 0.35
    this.side = side; this.back = beast.kind.shape.find((s) => s.joint === 'spine')
    // Beside the other and a little behind, but never closer to the player than a step.
    this.at = { x: a.x + Math.cos(way) * side * off + Math.sin(way) * 0.35, z: a.z - Math.sin(way) * side * off + Math.cos(way) * 0.35, yaw: 0, speed: 0, act: 'appear', phase: '', t: 0, length: 1.15, calm: true, fond: true }
    this.at.yaw = angleTo(this.at, me)
    this.play = 'greet'; this.left = 6; this.steps = 0; this.round = 0
    beast.root.visible = true
    game.effects.gate(this.at, { colour: beast.glowColour, size: 0.75, hold: 1.6 }); play('dig', { ...this.at, y: 0.1 })
    game.hud.call(pet.name, '놀러 왔어요', 'good', 2)
  }

  // How far the middles of the two stay apart.
  get room() { const r = (b) => Math.min(0.5, (b.kind.wide || 0.75) / 2) * b.root.scale.x; return r(this.beast) + r(this.care.beast) + 0.06 }
  get size() { return this.beast.root.scale.x }
  act(act, length) { Object.assign(this.at, { act, length, t: 0 }) }
  busy() { const a = this.at; return ['appear', 'happy', 'eat', 'hop', 'sing', 'taunt'].includes(a.act) && a.t < a.length }
  face(dt, to, fast = 5) { const a = this.at; a.yaw = turn(a.yaw, angleTo(a, to), dt * fast); return Math.abs(wrap(angleTo(a, to) - a.yaw)) < 0.25 }
  // What stands near enough to the two to be looked at together.
  get toys() { return this.care.keepsakes.filter((k) => dist(k, this.care.at) < 1.9) }
  // The middle of its body, as for the other one.
  get middle() { return this.care.middleOf(this.beast, this.back) }
  // Whether it is on the picture.
  get seen() { const p = this.at.act !== 'appear' && this.care.game.stage.onScreen(this.at, this.middle); return !!p && Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.95 }
  walk(dt, to, speed, stop) { return this.care.walk.call(this, dt, to, speed, stop) }
  next(what, left) { this.play = what; this.left = left; this.round = 0; this.mid = this.toy = null }

  // Under the finger: stroked like the other one.
  stroked(moved) {
    if (this.at.act === 'appear') return
    this.rub = Math.min(1.2, (this.rub || 0) + moved / 130); this.strokedAt = this.care.time
    if (this.rub > 0.35 && this.at.act !== 'stroked') { this.act('stroked', 3); play('purr', { ...this.at, y: 0.3 }) }
  }
  cheer() { if (!this.busy()) { this.act('happy', 1.2); this.care.love(1, '♪', 'doze', this) } }

  update(dt) {
    const { care, at: a } = this, { game, at: b } = care, me = game.body
    a.t += dt; a.speed = 0; this.rub = Math.max(0, (this.rub || 0) - dt * 0.8); this.left -= dt
    if (a.act === 'stroked') {
      if (care.time - this.strokedAt > 0.8) this.act('sit', 5)
      else if (a.t > 1.6 && !this.pleased) { // once a visit, it counts between the two of them as well
        this.pleased = true; care.love(3, '♥', 'love', this)
        if ((this.pet.mood || 0) < 3) { if (this.pet.mood === 2) count(game.save, 'care'); nearer(this.pet); this.pet.mood = (this.pet.mood || 0) + 1; game.keep() }
      }
    } else if (!this.busy()) this.doing(dt, me, b)
    this.apart(b, this.room, dt); this.apart(me, 0.55, dt)
    this.steps += a.speed * dt
    if (this.steps > (this.beast.kind.floats ? 0.6 : 0.2)) { this.steps = 0; play(this.beast.kind.floats ? 'flap' : 'step', { x: a.x, y: 0, z: a.z }) }
    this.beast.update(dt, a, this.watching || me)
  }
  // Never one inside the other.
  apart(o, room, dt) { const a = this.at, d = dist(a, o); if (d < room) { const way = d > 0.01 ? angleTo(o, a) : a.yaw + Math.PI, k = Math.min(room - d, Math.max(0.04, dt * 2.4)); a.x += Math.sin(way) * k; a.z += Math.cos(way) * k } }
  // Its place at the other's side and a little behind, both of them seen by the player.
  place(b, me) { const way = angleTo(me, b), off = this.room + 0.06, s = this.side * 0.84 * off, back = 0.56 * off; return { x: b.x + Math.cos(way) * s + Math.sin(way) * back, z: b.z - Math.sin(way) * s + Math.cos(way) * back } }

  doing(dt, me, b) {
    const { care, at: a } = this, idle = () => { if (a.act !== 'idle') this.act('idle', 1) }
    this.watching = null
    const o = care.thing, occupied = o || care.stunt || care.change || care.carrying || care.smiling > 0
    if (occupied && this.play !== 'beside') this.next('beside', 5)
    if (b.act === 'sleep') { if (this.play !== 'nap') this.next('nap', 99) } else if (this.play === 'nap') this.next('beside', 4)
    if (dist(a, b) > 2.2 && this.play !== 'chase') { idle(); this.walk(dt, b, 1.7, this.room + 0.2); return } // the two have walked on
    if (this.play === 'greet') {
      idle()
      if (!this.walk(dt, b, 1.4, this.room + 0.12)) return
      if (this.face(dt, b)) { this.act('happy', 1.2); care.love(1, '♥', 'love', this); care.welcome(a); play('chirp', { ...a, y: 0.3 }); this.next('beside', 4) }
    } else if (this.play === 'chase') { // round and round, the other after it
      idle()
      if (me.duck > 0.25 || dist(me, b) > 3.4) return this.next('beside', 5) // called, or left behind
      this.mid ||= { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }
      const m = this.mid, r = Math.max(0.55, this.room * 0.85), way = angleTo(m, a) + this.side * 0.75
      const to = { x: m.x + Math.sin(way) * r, z: m.z + Math.cos(way) * r }, was = angleTo(m, a)
      this.walk(dt, to, 1.35, 0.02); this.round += Math.abs(wrap(angleTo(m, a) - was))
      if (this.round > Math.PI * 4 || this.left < 0) { this.act('happy', 1.2); care.welcome(a); this.next('beside', 5) }
    } else if (this.play === 'look') { // at something that stands in the room
      const k = this.toy ||= this.toys[Math.floor(Math.random() * this.toys.length)]
      idle()
      if (!k || this.left < 0) return this.next('beside', 4)
      if (this.walk(dt, k, 1.1, 0.3 * this.size + 0.1) && this.face(dt, k)) { this.act('eat', 1.1); care.love(1, '♪', 'doze', this); this.next('beside', 5) }
    } else if (this.play === 'sing') { idle(); if (this.face(dt, b)) { this.act('sing', 1.8); care.love(1, '♪', 'doze', this); this.next('beside', 4) } }
    else { // at the other's side
      const there = this.walk(dt, this.place(b, me), 1.2, a.act === 'sit' || a.act === 'sleep' ? 0.3 : 0.07)
      if (!there) return idle()
      this.watching = o && o.state !== 'held' ? o : care.stunt || care.change || care.thing ? b : null
      this.face(dt, this.watching || me, 3)
      if (this.play === 'nap') { if (a.act !== 'sleep') this.act('sleep', 60); if (Math.floor(a.t / 2.3) !== Math.floor((a.t - dt) / 2.3)) care.love(1, 'z', 'doze', this) }
      else if (a.act !== 'sit' && this.left < 3.5) this.act('sit', 60); else if (a.act !== 'sit') idle()
      if (this.play === 'beside' && this.left < 0) { const g = Math.random() < 0.4 ? FOND[temperOf(this.pet)] : GAMES[Math.floor(Math.random() * GAMES.length)]; if (occupied || !care.free || me.duck > 0.25 || dist(me, b) > 2.9 || (g === 'look' && !this.toys.length)) this.left = 2; else if ((this.games = (this.games || 0) + 1) > 3) { this.games = 0; this.left = 45 } // enough for now: side by side, until they doze off
        else { this.next(g, 9); if (g === 'chase') play('chirp', { ...a, y: 0.3 }) } }
    }
  }
  // What the other one does while they play. Returns whether it is taken up by it.
  leads(dt) {
    const { care, at: a } = this
    if (this.play !== 'chase' || a.act !== 'idle') return false
    if (care.at.act !== 'idle') care.act('idle', 1)
    care.still = 0
    care.walk(dt, a, 1.3, this.room)
    return true
  }
  gap(e) { return this.care.gap(e, this) }
  dispose() { this.beast.dispose() }
}
