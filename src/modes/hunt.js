// A trial: the monster is not called, it is found. The pet notices something, wet footprints lead through the room,
// and whoever comes near without a rush meets it at whatever it is doing. One kind only, for now.
// A phone knows nothing of beds and walls, so nothing is ever hidden behind them: it is unseen until the player is near.
import { clamp, dist, angleTo, turn, wrap } from '../game/math.js'
import { play } from '../view/sound.js'
import { print } from '../view/runes.js'
import { buzz } from '../app.js'
import { withEnd } from '../words.js'

export const PREY = 'isul'
export const HUNT = {
  near: 2.5, nearSmall: 1.9, // from here on it can be seen
  far: [2.7, 3.2], farSmall: [2, 2.4], // how far off it is at first
  rests: [1, 2], rest: 1.25, // places where it has been before, and how near one has to come to see that it has gone on
  blocked: 4.5, comes: 0.4, // whoever gets no nearer for so many seconds has a wall before them: it comes, unseen, at this pace
  help: 11, // seconds of looking before an arrow helps
  // It is busy, pricks up its ears, looks round, and is busy again: one may walk only while it is busy, and the nearer, the better.
  // Each time it has looked it is busy for a shorter while. Sometimes it only pricks up its ears.
  busy: [1, 2.9], shorter: 0.9, least: 0.5, tell: [0.7, 0.16], looks: [1, 2.2], // (tell: from far, from near: beside it there is hardly a warning)
  loud: [0.78, 0.5], // m/s it does not hear, from far and from near
  grace: 0.3, slip: [0.14, 0.085], // once it looks: seconds to come to a stop, and metres after which it has seen the player move
  keener: 0.92, // each one come near to in a row makes the next one so much harder to fool
  sudden: 0.45, // beside it, so often it looks round without any warning
  touch: 0.62, // as near as one can get
  flights: 2, // after so many it is gone for good
  chance: [0.2, 0.95], open: [0.8, 4.5], // from where it is first seen, to right beside it
}
// What it is at says how it will behave: id, words, how long it stays busy, how often it only pricks up its ears, how often it looks without warning
const DOES = [['sleep', '자고 있어요. 푹 자지만 번쩍 깨요', 1.45, 0.1, 1.5], ['eat', '바닥의 이슬을 핥고 있어요', 1, 0.25, 1], ['sing', '노래해요. 자꾸 돌아보는 척해요', 0.8, 0.5, 0.6]]
const LENGTH = { eat: 2.2, sing: 2.4, sleep: 9 }
const MARKS = 12, GAP = 0.25

export class HuntMode {
  constructor(game, { beast, petBeast, pet, at, seed = Math.random }) {
    Object.assign(this, { game, beast, petBeast, pet, random: seed })
    this.small = game.set.room === 'small'
    this.keen = HUNT.keener ** Math.min(8, game.huntRow || 0)
    this.near = this.small ? HUNT.nearSmall : HUNT.near
    this.colour = beast.glowColour
    this.high = (beast.kind.tall || 0.8) * 0.55
    this.petAt = { x: at.x, z: at.z, yaw: at.yaw, speed: 0, act: 'appear', phase: '', t: 0, length: 1.15, calm: true }
    const look = game.body.look
    this.at = { x: 0, z: 0, yaw: 0, speed: 0, act: 'idle', phase: '', t: 0, length: 1, calm: true, unarmed: true, veil: 1 }
    Object.assign(this.at, this.place(Math.atan2(look.x, look.z), [0.9, 2], this.small ? HUNT.farSmall : HUNT.far))
    this.step = 'sense'
    this.rests = HUNT.rests[this.random() < 0.5 ? 0 : 1]
    this.time = this.sought = this.beat = this.wary = this.fled = this.shine = 0
    beast.gone.value = 1
    beast.root.visible = false
    this.marks = Array.from({ length: MARKS }, () => game.effects.floorSign(print(), 0.085))
    for (const m of this.marks) m.material.color.set(this.colour)
    this.trail(at)
    play('dig', at)
    game.hud.crosshair('off')
    this.leave()
  }

  leave() { this.game.hud.buttons([{ text: '돌아가기', id: 'leave', do: () => this.game.huntOver('back') }]) }
  between([a, b]) { return a + (b - a) * this.random() }
  // Somewhere round the player, off to one side, so that they have to turn and look.
  place(from, turned, far) {
    const { body } = this.game, a = from + (this.random() < 0.5 ? -1 : 1) * this.between(turned), d = this.between(far)
    return { x: body.x + Math.sin(a) * d, z: body.z + Math.cos(a) * d }
  }

  // ---- footprints ----------------------------------------------------------------
  trail(from) { this.from = { x: from.x, z: from.z }; this.bend = (this.random() < 0.5 ? -1 : 1) * 0.35; this.shown = 0 }
  drawTrail(dt) {
    const a = this.from, b = this.at, way = dist(a, b), count = Math.min(MARKS, Math.max(2, Math.floor(way / GAP))), on = this.step === 'sense' || this.step === 'seek'
    if (this.step !== 'sense' || this.petAt.t > 1.3) this.shown += dt * 7
    const sx = (b.z - a.z) * this.bend, sz = -(b.x - a.x) * this.bend, run = (this.time * 6) % (count + 5)
    this.marks.forEach((m, i) => {
      const u = (i + 0.7) / count, w = 2 * u * (1 - u)
      const dx = b.x - a.x + (2 - 4 * u) * sx, dz = b.z - a.z + (2 - 4 * u) * sz, l = Math.hypot(dx, dz) || 1, side = i % 2 ? 0.055 : -0.055
      m.position.x = a.x + (b.x - a.x) * u + w * sx + dz / l * side; m.position.z = a.z + (b.z - a.z) * u + w * sz - dx / l * side
      m.rotation.y = Math.atan2(dx, dz) + Math.PI // the picture's top is where it went
      // A light runs along them, towards where it is.
      const aim = on && i < count && i < this.shown ? 0.5 + 0.5 * Math.exp(-((i - run) ** 2) * 0.7) : 0
      m.material.opacity += (aim - m.material.opacity) * Math.min(1, dt * (aim ? 10 : 2.5))
      m.visible = m.material.opacity > 0.02
    })
  }

  // ---- every frame ---------------------------------------------------------------
  update(dt) {
    const { game, at, petAt, beast } = this, { body, stage, effects, hud } = game, go = body.steady ? dt : 0
    if (go) {
      this.time += go; at.t += go; petAt.t += go; at.speed = petAt.speed = 0
      this[this.step](go)
      if (!this.beast) return // handed on to what comes next
    } else hud.arrow(null)
    beast.root.visible = at.veil < 1
    beast.update(go, at, (this.step === 'met' && this.mood !== 'busy') || this.step === 'feed' || this.step === 'bye' ? body : null)
    this.petBeast.update(go, petAt, at)
    this.drawTrail(go)
    effects.update(go, null, body)
    stage.lightAt(beast.root.visible ? at : petAt)
  }

  act(act, length = 1, who = this.at) { Object.assign(who, { act, length, t: 0 }) }
  go(dt, who, to, speed, stop = 0.05) {
    const d = dist(who, to)
    if (d <= stop) return true
    who.yaw = turn(who.yaw, angleTo(who, to), dt * 6)
    if (Math.abs(wrap(angleTo(who, to) - who.yaw)) > 1) return false
    const s = Math.min(d - stop, speed * dt), a = angleTo(who, to)
    who.x += Math.sin(a) * s; who.z += Math.cos(a) * s; who.speed = s / dt
    return false
  }

  // The pet comes out, and is the first to notice.
  sense(dt) {
    const { petAt, pet, game } = this
    if (petAt.act === 'appear') { if (petAt.t < 1.2) return; this.act('idle', 1, petAt); petAt.t = 1.2; play('chirp', { ...petAt, y: 0.4 }, this.petBeast.kind); play('rustle', this.at); buzz(20); game.hud.guide(`${withEnd(pet.name, '이', '가')} 무언가 느꼈어요`, `${withEnd(pet.name, '이', '가')} 보는 쪽으로 몸을 돌려 보세요`); game.hud.float(game.stage.onScreen(petAt, 0.9), '!', 'love') }
    petAt.yaw = turn(petAt.yaw, angleTo(petAt, this.at), dt * 4)
    if (petAt.t > 2.6) this.begin()
  }
  begin() { this.step = 'seek'; this.sought = this.blocked = 0; this.coming = false; this.best = Infinity; this.leave() }

  seek(dt) {
    const { game, at, petAt } = this, { body, stage, hud, effects } = game, d = dist(body, at), gone = this.rests > 0, near = gone ? HUNT.rest : this.near
    this.sought += dt
    // It goes ahead a little and looks where the player should.
    const lead = clamp(d - 1.15, 0, 0.95), a = angleTo(body, at), to = { x: body.x + Math.sin(a) * lead + Math.cos(a) * 0.45, z: body.z + Math.cos(a) * lead - Math.sin(a) * 0.45 }
    if (dist(petAt, to) > (this.leading ? 0.12 : 0.5)) { this.leading = !this.go(dt, petAt, to, 1.2, 0.1) } else { this.leading = false; petAt.yaw = turn(petAt.yaw, angleTo(petAt, at), dt * 5) }
    // Nearer: oftener. The phone has one strength only, so the pause between two says how near it is.
    if ((this.beat -= dt) <= 0) {
      this.beat = clamp(0.35 + (d - near) * 0.95, 0.4, 2.2)
      play(this.odd ? 'rustle' : 'wisp', { ...at, y: 0.3 }); this.odd = !this.odd
      buzz(15)
      effects.ring(at, this.colour, 0.5, 0.9)
    }
    if (d < near + (gone ? 2 : 1) && (this.shine -= dt) <= 0) { this.shine = 0.07; effects.burst({ x: at.x, y: this.high * (0.5 + Math.random()), z: at.z }, { count: 1, colour: this.colour, speed: 0.15, size: 0.045, life: 0.9, fall: -0.1, up: 0.1, spread: 0.45 }) }
    at.veil = gone || d > near + 0.5 ? 1 : 0.9
    if (d < this.best - 0.12) { this.best = d; this.blocked = 0 } else this.blocked += dt
    if (this.blocked > HUNT.blocked) this.coming = true
    if (this.coming && d > near - 0.2) { at.x -= Math.sin(a) * HUNT.comes * dt; at.z -= Math.cos(a) * HUNT.comes * dt }
    const p = stage.onScreen(at, this.high), seen = !p.behind && Math.abs(p.x) < 0.85 && Math.abs(p.y) < 0.95
    hud.arrow(this.sought > HUNT.help ? p : null)
    if (gone && d < near && p.inside) return this.goneOn()
    if (d >= near) hud.guide(this.fled ? '다른 데로 숨었어요' : '발자국을 따라가세요', gone ? (this.been ? '아직 젖어 있어요. 멀지 않아요' : '반짝이는 쪽으로 가 보세요') : d < near + 0.6 ? '바로 근처예요. 천천히 다가가세요' : '가까울수록 소리가 잦아져요')
    else if (!seen) hud.guide('바로 옆에 있어요', '폰을 천천히 돌려 보세요')
    else this.meet()
  }

  // It was here a moment ago: a wet spot, and the prints go on.
  goneOn() {
    const { at, game } = this, here = { x: at.x, z: at.z }
    this.rests--; this.been = true
    game.effects.ring(here, this.colour, 0.8); game.effects.burst({ x: here.x, y: 0.1, z: here.z }, { count: 26, colour: this.colour, speed: 0.9, size: 0.05, life: 0.9, fall: 2, up: 1, spread: 0.3 })
    play('rustle', here); play('chirp', { ...this.petAt, y: 0.4 }, this.petBeast.kind); buzz(60)
    game.hud.call('방금까지 여기 있었어요', '발자국이 이어져요', '', 1.5)
    Object.assign(at, this.place(angleTo(game.body, here), [0.9, 1.9], this.small ? HUNT.farSmall : HUNT.far))
    this.trail(here); this.begin()
  }

  meet() {
    const { game, at } = this
    this.step = 'met'; this.wary = 0
    this.does = DOES[Math.floor(this.random() * DOES.length)]
    this.act(this.does[0], LENGTH[this.does[0]])
    at.yaw = angleTo(at, game.body) + (this.random() < 0.5 ? -1 : 1) * this.between([1, 1.9]) // not turned to the player
    this.voice = 1.2; this.looked = 0; this.turnTo = at.yaw
    this.phase('busy')
    game.hud.arrow(null)
    game.hud.call('찾았다!', this.does[1], 'good', 1.3)
    game.effects.ring(at, this.colour, 1)
    play('knot'); buzz(60)
    const pick = (run) => () => { if (game.body.resting) return game.body.wake(); if (game.body.steady && this.step === 'met') run() }
    game.hud.buttons([
      { text: '기습', id: 'strike', main: true, do: pick(() => game.huntFight(this, this.worth(HUNT.open))) },
      { text: '먹이', id: 'feed', do: pick(() => this.throwFood()) },
      { text: '보내기', id: 'letgo', do: pick(() => this.letGo()) },
    ])
  }
  // How much the nearness is worth. The last steps count most.
  get nearness() { return clamp((this.near - dist(this.game.body, this.at)) / (this.near - HUNT.touch), 0, 1) }
  by([far, near]) { return far + (near - far) * this.nearness }
  worth([least, most]) { return least + (most - least) * this.nearness ** 1.35 }

  phase(name) {
    this.mood = name; this.left = 0; this.moodT = 0
    if (name === 'busy') { this.left = this.does[2] * this.between(HUNT.busy) * Math.max(HUNT.least, HUNT.shorter ** this.looked); this.act(this.does[0], LENGTH[this.does[0]]) }
    if (name === 'tell') { this.left = this.by(HUNT.tell); this.act('idle', 9); play('chirp', { ...this.at, y: this.high }, this.beast.kind); buzz(20); this.game.hud.float(this.game.stage.onScreen(this.at, this.high * 2), '?', 'love') }
    if (name === 'look') { this.act('idle', 9); this.left = this.between(HUNT.looks); this.looked++; buzz(60) }
  }

  met(dt) {
    const { at, petAt, game } = this, { body, hud } = game, d = dist(body, at)
    at.veil = 0
    petAt.yaw = turn(petAt.yaw, angleTo(petAt, at), dt * 5)
    if (petAt.act !== 'sit') this.act('sit', 9, petAt)
    this.moodT += dt
    if (this.moodT > this.left) this.phase(this.mood === 'busy' ? (this.random() < HUNT.sudden * this.does[4] * this.nearness ? 'look' : 'tell') : this.mood === 'tell' && this.random() > this.does[3] ? 'look' : 'busy')
    const { mood } = this
    if (mood === 'look') { // creeping on is seen as well: what counts is the way, not the pace
      if (this.moodT < HUNT.grace || !this.stood) this.stood = { x: body.x, z: body.z, was: this.wary }
      this.wary = clamp(Math.max(this.wary, this.stood.was * 0.5 + dist(body, this.stood) / (this.by(HUNT.slip) * this.keen)), 0, 1)
    } else {
      this.stood = null
      const over = body.settled ? body.pace - this.by(HUNT.loud) * this.keen : 0
      this.wary = clamp(this.wary + (over > 0 ? 0.5 + over * 2.2 : mood === 'busy' ? -0.3 : 0) * dt, 0, 1)
    }
    if (d < HUNT.touch * 0.7) this.wary = 1 // stepped on
    if (this.wary >= 1) return this.flee()
    at.yaw = turn(at.yaw, mood === 'look' ? angleTo(at, body) : this.turnTo, dt * (mood === 'look' ? 7 : 3))
    if (mood === 'busy' && at.t > at.length + 0.5) this.act(at.act, at.length)
    hud.hold(this.wary) // the ring fills as it grows wary
    if (mood === 'look') hud.guide('멈추세요!', '이쪽을 보고 있어요')
    else if (mood === 'tell') hud.guide('귀를 쫑긋…', '곧 돌아볼지도 몰라요')
    else hud.guide(this.nearness > 0.93 ? '바로 곁이에요' : '지금 다가가세요', this.nearness > 0.93 ? '더 가까이 갈 수 없어요. 지금이에요' : '가까울수록 좋아요')
    this.offer()
    if (mood === 'busy' && (this.voice -= dt) <= 0) { this.voice = 2.6; play({ sleep: 'purr', eat: 'munch', sing: 'song' }[at.act] || 'purr', { ...at, y: this.high }, this.beast.kind) }
  }
  // What it would bring to act now, on the buttons themselves.
  offer() {
    const say = (id, text) => { const e = document.getElementById(id); if (e && e.textContent !== text) e.textContent = text }
    say('strike', `기습 ${this.worth(HUNT.open).toFixed(1)}초`)
    say('feed', `먹이 ${Math.round(this.worth(HUNT.chance) * 20) * 5}%`)
  }

  flee() {
    const { at, game } = this
    this.fled++; game.hud.hold(0)
    this.step = 'run'
    this.last = { x: at.x, z: at.z }
    this.goal = this.place(angleTo(game.body, at), [0.8, 1.4], this.small ? HUNT.farSmall : HUNT.far)
    this.act('hop', 0.45)
    game.hud.guide(''); this.leave()
    game.hud.call('눈치챘다!', this.fled >= HUNT.flights ? '멀리 달아나요' : '저쪽으로 달아나요', 'warn', 1.6)
    play('chirp', { ...at, y: this.high }, this.beast.kind); buzz(60)
  }
  run(dt) {
    const { at } = this
    if (at.t > at.length) { at.t = 0; play('step', at) }
    this.ran = (this.ran || 0) + dt
    this.go(dt, at, this.goal, 2.1)
    at.veil = clamp((this.ran - 0.5) / 0.7, 0, 1)
    if (this.ran < 1.5) return
    this.ran = 0
    if (this.fled >= HUNT.flights) return this.game.huntOver('fled')
    Object.assign(at, this.goal); this.wary = 0; at.veil = 1
    this.act('idle'); this.trail(this.last); this.begin()
  }

  // ---- what the player may do -----------------------------------------------------
  throwFood() {
    const { game, at } = this, { body, effects, stage } = game, a = angleTo(at, body), fly = 0.65
    game.huntNear(this); this.step = 'feed'; this.odds = Math.round(this.worth(HUNT.chance) * 20) / 20; game.hud.hold(0)
    game.hud.buttons([]); game.hud.guide('')
    const o = this.food = { mesh: effects.makeFood('peach'), x: body.x - Math.sin(a) * 0.35, y: body.y - 0.25, z: body.z - Math.cos(a) * 0.35, t: 0 }
    const to = { x: at.x + Math.sin(a) * 0.34, z: at.z + Math.cos(a) * 0.34 }
    Object.assign(o, { vx: (to.x - o.x) / fly, vz: (to.z - o.z) / fly, vy: (4.9 * fly * fly - o.y + 0.045) / fly })
    stage.world.add(o.mesh); o.mesh.position.set(o.x, o.y, o.z)
    play('throw', o)
    this.act('idle', 9)
  }
  feed(dt) {
    const { at, game, food: o } = this
    at.veil = 0
    at.yaw = turn(at.yaw, angleTo(at, game.body), dt * 4)
    if (at.act !== 'eat') {
      o.t += dt
      if (o.t < 0.65) { o.vy -= 9.8 * dt; o.x += o.vx * dt; o.y = Math.max(0.045, o.y + o.vy * dt); o.z += o.vz * dt; o.mesh.rotation.x += dt * 9 }
      else { o.y = 0.045; if (!o.down) { o.down = true; play('step', o) } }
      if (o.t > 1.5) { this.act('eat', 2.2); play('munch', { ...at, y: 0.3 }) }
    } else {
      Object.assign(o, this.beast.mouth(game.stage.world))
      o.mesh.scale.setScalar(Math.max(0.01, 1 - at.t / 1.4))
      if (at.t > 2.3) return game.huntFed(this, this.odds)
    }
    o.mesh.position.set(o.x, o.y, o.z)
  }

  letGo() {
    const { game, at } = this
    this.step = 'bye'; game.hud.hold(0)
    game.hud.buttons([]); game.hud.guide('')
    this.act('happy', 1.4)
    play('chirp', { ...at, y: this.high }, this.beast.kind)
    for (let i = 0; i < 3; i++) game.hud.float(game.stage.onScreen(at, this.high * 1.8), '♥', 'love', i * 0.15)
  }
  bye(dt) {
    const { at, game } = this
    at.veil = clamp((at.t - 1.3) / 0.8, 0, 1)
    at.yaw = turn(at.yaw, angleTo(at, game.body), dt * 4)
    if (at.t > 2.2) game.huntOver('free')
  }

  // The bodies go on into the next part as they stand.
  hand() { const { beast, petBeast } = this; this.beast = this.petBeast = null; return { beast, petBeast } }
  tap() { }
  dispose() {
    const { hud } = this.game
    for (const m of this.marks) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose() }
    if (this.food) { const { mesh } = this.food; mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.map?.dispose(); mesh.material.dispose() }
    this.beast?.dispose(); this.petBeast?.dispose()
    hud.buttons([]); hud.guide(''); hud.arrow(null); hud.hold(0)
  }
}
