// Time with the pet between fights. It lives on the real floor: a touch on the floor calls it there,
// rubbing it on the screen strokes it, and things thrown to it really land in the room.
import { angleTo, clamp, dist, turn, wrap } from '../game/math.js'
import { play, setThroat } from '../view/sound.js'
import { count } from '../game/trail.js'
import { bodySize } from '../game/tricks.js'

const REACH = 0.3 // distance at which it can pick something up with its mouth
const nameOf = (beast, pet) => beast.kind.variants[pet.variant].name
const JOYS = ['stroke', 'food', 'ball']

export class CareMode {
  constructor(game, { beast, pet, at }) {
    Object.assign(this, { game, beast, pet })
    this.at = { x: at.x, z: at.z, yaw: at.yaw ?? 0, speed: 0, act: 'happy', phase: '', t: 0, length: 1.6, calm: true }
    this.goal = null // {x, z, why}
    this.thing = null // {kind, mesh, x, y, z, vx, vy, vz, state}
    this.joys = new Set()
    this.rub = 0
    this.smiling = 0
    this.still = 0
    this.time = 0
    this.steps = 0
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
    this.onMove = (e) => { if (e.buttons) this.stroke(e) }
    this.view.addEventListener('pointermove', this.onMove)
  }

  buttons() {
    const { hud } = this.game, off = !!this.thing || !!this.change
    this.next ||= this.change ? null : this.game.nextBody() // the body it may change into, once it is here
    hud.buttons([
      ...(this.next && !this.change ? [{ text: '진화', id: 'evolve', icon: 'evolve', off, main: true, do: () => this.evolve() }] : []),
      { text: '먹이', id: 'food', icon: 'food', off, do: () => this.give('food') },
      { text: '공', id: 'ball', icon: 'ball', off, do: () => this.give('ball') },
      ...(this.game.canPhoto && !this.next ? [{ text: '사진', id: 'photo', icon: 'photo', off: off || this.smiling > 0, do: () => this.smile() }] : []),
      { text: '싸우러', id: 'leave', icon: 'fight', main: !this.next, do: () => this.game.careOver() },
    ])
  }

  // Turns to the player and is pleased; then the picture is taken.
  smile() {
    if (this.game.body.resting) return this.game.body.wake()
    if (this.thing || this.change || this.smiling > 0) return
    this.goal = null
    this.act('happy', 1.4)
    this.smiling = 0.75
    play('chirp', { ...this.at, y: 0.3 })
    this.buttons()
  }

  // It stands still, light gathers in it, and out of the light comes another body in the same place.
  evolve() {
    const { game } = this
    if (game.body.resting) return game.body.wake()
    if (this.thing || this.change || !this.next) return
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
  get middle() { return this.beast.kind.floats ? this.beast.partAt(this.back, this.game.stage.world).y : this.back.y * 0.85 * this.beast.root.scale.x }

  // ---- what the player does ---------------------------------------------------

  line(e) { return { from: this.game.body, dir: this.game.stage.through(e.clientX, e.clientY) } }

  // How far the finger is from the pet, in metres, at the pet's distance.
  gap(e) {
    const { from, dir } = this.line(e)
    const to = { x: this.at.x - from.x, y: this.middle - from.y, z: this.at.z - from.z }
    const along = to.x * dir.x + to.y * dir.y + to.z * dir.z
    return along < 0 ? 9 : Math.hypot(to.x - dir.x * along, to.y - dir.y * along, to.z - dir.z * along)
  }

  stroke(e) {
    const moved = this.finger ? Math.hypot(e.clientX - this.finger.x, e.clientY - this.finger.y) : 0
    this.finger = { x: e.clientX, y: e.clientY }
    if (this.change || !this.game.body.steady || this.gap(e) > 0.42 * this.reach * this.beast.root.scale.x) return
    if (this.thing && this.thing.state !== 'rest') return
    this.rub = Math.min(1.2, this.rub + Math.min(moved, 60) / 130)
    if (this.rub > 0.35 && this.at.act !== 'stroked') { this.act('stroked', 3); play('purr', { ...this.at, y: 0.3 }) }
    this.strokedAt = this.time
  }

  tap(e) {
    this.finger = null
    if (!e || !this.game.body.steady || this.thing || this.change) return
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

  give(kind) {
    const { stage, body, effects } = this.game
    if (body.resting) return body.wake() // back from another page: the first touch only goes on
    if (this.thing || this.change || !body.steady) return
    const d = stage.look(), flat = Math.hypot(d.x, d.z) || 1
    const from = { x: body.x + d.x * 0.4, y: body.y - 0.25, z: body.z + d.z * 0.4 }
    // Lands where the player looks, between one and three metres away.
    const ahead = stage.floorAhead(body), far = clamp(ahead ? ahead.distance : 3, 1, 3), fly = 0.55 + far * 0.12
    const to = { x: body.x + (d.x / flat) * far, z: body.z + (d.z / flat) * far }
    const mesh = kind === 'food' ? effects.makeFood() : effects.makeBall()
    this.thing = { kind, mesh, ...from, vx: (to.x - from.x) / fly, vz: (to.z - from.z) / fly, vy: (4.9 * fly * fly - from.y) / fly, state: 'air', bounces: 0 }
    stage.world.add(mesh)
    play('throw', from)
    this.buttons()
  }

  // ---- what the pet does -------------------------------------------------------

  act(act, length) { Object.assign(this.at, { act, length, t: 0 }) }

  walk(dt, to, speed, stop) {
    const a = this.at, d = dist(a, to)
    a.yaw = turn(a.yaw, angleTo(a, to), dt * 6)
    const facing = Math.abs(wrap(angleTo(a, to) - a.yaw)) < 0.9
    if (d <= stop + 0.004) { a.speed = 0; return true } // rounding may leave a hair of the way
    const s = facing ? Math.min(d - stop, speed * dt) : 0
    a.x += Math.sin(angleTo(a, to)) * s; a.z += Math.cos(angleTo(a, to)) * s
    a.speed = s / Math.max(dt, 1e-4)
    return false
  }

  told() { this.game.hud.mood(this.pet.name || nameOf(this.beast, this.pet), this.pet.mood || 0) }

  // Hearts over its head, or whatever it feels.
  love(n = 1, sign = '♥', kind = 'love') { const { stage, hud } = this.game, y = this.beast.kind.floats ? this.middle + 0.25 : this.middle + 0.3; for (let i = 0; i < n; i++) hud.float(stage.onScreen(this.at, y), sign, kind) }

  joy(kind) {
    const { hud, effects } = this.game, { pet, at } = this
    effects.burst({ x: at.x, y: this.middle + 0.15, z: at.z }, { count: 16, colour: 0xffb04d, speed: 0.7, size: 0.045, life: 0.9, fall: -0.3 })
    this.love(3)
    if (this.joys.has(kind)) return
    this.joys.add(kind)
    if (pet.mood === 2) count(this.game.save, 'care') // only when it gets there, not when it is there already
    pet.mood = Math.min(3, (pet.mood || 0) + 1)
    this.game.keep(); this.told()
    if (pet.mood >= 3) { hud.call('기분이 최고예요', '다음 싸움은 기술이 준비된 채로 시작해요', 'good', 2.4); play('bond') }
    else { hud.mark(JOYS.length - pet.mood > 0 ? `기분 ${pet.mood} / 3` : '', '#ffb04d'); play('chirp', { ...at, y: 0.3 }) }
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
      if (this.change) this.changing(dt)
      else if (this.smiling > 0) {
        at.yaw = turn(at.yaw, angleTo(at, body), dt * 7)
        this.still = 0
        if ((this.smiling -= dt) <= 0) { this.buttons(); game.photo() }
      } else if (!this.withThing(dt)) this.idle(dt, body)
      this.steps += at.speed * dt
      if (this.steps > (beast.kind.floats ? 0.6 : 0.2)) { this.steps = 0; play(beast.kind.floats ? 'flap' : 'step', { x: at.x, y: 0, z: at.z }) }
      this.guide()
    }
    beast.update(body.steady ? dt : 0, at, this.thing && this.thing.state !== 'held' ? this.thing : body)
    effects.update(dt, null, body)
    stage.lightAt(at)
    hud.arrow(body.steady ? stage.onScreen(at, beast.kind.floats ? this.middle : 0.25) : null)
  }

  guide() {
    const { hud } = this.game
    if (this.change) hud.guide('')
    else if (this.game.evolving && this.next) hud.guide('아래의 진화를 눌러 주세요', '빛 속에서 몸이 바뀌어요')
    else if (this.thing?.state === 'rest') hud.guide('')
    else if (!this.joys.has('stroke')) hud.guide('손가락으로 쓰다듬어 보세요', '바닥을 누르면 그리로 와요')
    else if (!this.thing && this.joys.size === 1 && this.joys.has('stroke') && (this.game.save.pets[this.game.save.active]?.mood || 0) < 3) hud.guide('먹이와 공도 줘 보세요', '기분이 최고면 다음 싸움이 쉬워져요')
    else hud.guide('')
  }

  idle(dt, me) {
    const a = this.at
    if (a.act === 'stroked') {
      if (this.time - (this.strokedAt || 0) > 0.8) this.act('sit', 5)
      else if (a.t > 1.6 && !this.joys.has('stroke')) this.joy('stroke')
      if (a.t > 1.7 && Math.floor(a.t / 1.7) !== Math.floor((a.t - dt) / 1.7)) { play('purr', { ...a, y: 0.3 }); this.love() }
      return
    }
    if (['happy', 'eat', 'hop', 'sing', 'taunt'].includes(a.act) && a.t < a.length) return
    if (this.goal) {
      if (a.act !== 'idle') this.act('idle', 1)
      if (this.walk(dt, this.goal, 1.3, 0.06)) { this.goal = null; this.act('sit', 6); play('chirp', { ...a, y: 0.3 }) }
      this.still = 0
      return
    }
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
    a.yaw = turn(a.yaw, angleTo(a, me), dt * 2)
    if (this.still > 4 && this.still < 24 && (this.whim = (this.whim ?? 3) - dt) < 0) { // does something of its own accord
      this.whim = 3.5 + Math.random() * 4
      const [act, length] = [['hop', 0.6], ['happy', 1.3], ['sing', 1.8], ['taunt', 1]][Math.floor(Math.random() * 4)]
      this.act(act, length); if (act === 'sing') this.love(1, '♪', 'doze'); else play('chirp', { ...a, y: 0.3 })
      return
    }
    if (a.act === 'sleep' && Math.floor(a.t / 1.9) !== Math.floor((a.t - dt) / 1.9)) this.love(1, 'z', 'doze')
    if (this.still > 25) { if (a.act !== 'sleep') this.act('sleep', 60) } else if (this.still > 2.5) { if (a.act !== 'sit') this.act('sit', 60) } else if (a.act !== 'idle') this.act('idle', 1)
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
    if (o.state === 'eaten') { this.clear(); this.act('happy', 1.4); this.joy('food'); return true }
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
    this.view.removeEventListener('pointermove', this.onMove)
    this.drop()
    this.beast.dispose()
    this.next?.dispose()
    const { hud } = this.game
    hud.buttons([]); hud.mood(null); hud.guide(''); hud.arrow(null)
  }
}
