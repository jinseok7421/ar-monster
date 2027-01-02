// The monster is not called, it is found. The pet notices something, footprints lead through the room, and whoever comes
// near in the way its temper asks for (see game/approach.js) may strike it unawares, give it food or let it go.
// A phone knows nothing of beds and walls, so nothing is ever hidden behind them: it is unseen until the player is near.
import { approach, helpOf, WAYS } from '../game/approach.js'
import { temperOf } from '../game/temper.js'
import { kindOf, calledIn } from '../game/evolved.js'
import { gradeOf } from '../game/species.js'
import { knownTreat, likes, TREATS } from '../game/close.js'
import { clamp, dist, angleTo, turn, wrap } from '../game/math.js'
import { play } from '../view/sound.js'
import { feather, print } from '../view/runes.js'
import { buzz } from '../app.js'
import { withEnd } from '../words.js'

export const HUNT = {
  near: 2.5, nearSmall: 1.9, // from here on it can be seen
  far: [2.7, 3.2], farSmall: [2, 2.4], // how far off it is at first
  rests: [1, 2], rest: 1.25, // places where it has been before, and how near one has to come to see that it has gone on
  blocked: 3, comes: 0.6, // whoever gets no nearer for so many seconds has a wall before them: it comes, unseen, at this pace
  help: 11, // seconds of looking before an arrow helps
  flights: 2, // after so many it is gone for good
  food: [0, 0.9, 0.7, 0.5, 0.34, 0.22], first: 0.2, // chance with food right beside it, by grade; and what part of that from where it is first seen
  open: [0.8, 4.5], // seconds it is dazed when struck from there, and from right beside it
}
const LENGTH = { eat: 2.2, sing: 2.4, sleep: 9, hop: 0.5, idle: 1 }
const MARKS = 12, GAP = 0.25

export class HuntMode {
  constructor(game, { beast, petBeast, pet, at, one, row = 0, seed = Math.random }) {
    Object.assign(this, { game, beast, petBeast, pet, random: seed })
    this.small = game.set.room !== 'wide'; this.spot = game.set.room === 'spot' // spot: hardly a step, an arm's length decides
    Object.assign(this, { one, row, temper: temperOf(one), kind: kindOf(one) })
    this.way = WAYS[this.temper]
    // A broad one is met from further off: near means near to its skin.
    this.help = helpOf(pet); this.taste = !!this.help.nose
    this.touch = Math.max(this.temper === 'lively' ? 0.95 : 0.62, 0.3 + this.kind.wide * 0.5)
    this.near = this.spot ? this.touch + 0.52 : this.small ? Math.max(HUNT.nearSmall, this.touch + 1.1) : Math.max(HUNT.near, this.touch + 1.6)
    this.range = (this.small ? HUNT.farSmall : HUNT.far).map((d, i) => (this.spot ? this.near + 0.02 + 0.06 * i : Math.max(d, this.near + 0.25))) // never met before it was looked for
    this.colour = beast.glowColour
    this.high = (this.kind.tall || 0.8) * 0.55
    this.petAt = { x: at.x, z: at.z, yaw: at.yaw, speed: 0, act: 'appear', phase: '', t: 0, length: 1.15, calm: true }
    const look = game.body.look
    this.at = { x: 0, z: 0, yaw: 0, speed: 0, act: 'idle', phase: '', t: 0, length: 1, calm: true, unarmed: true, veil: 1 }
    Object.assign(this.at, this.place(Math.atan2(look.x, look.z), [0.9, 2], this.range))
    this.step = 'sense'
    this.rests = HUNT.rests[this.help.quick || this.random() < 0.5 ? 0 : 1]
    this.time = this.sought = this.beat = this.fled = this.shine = 0
    beast.gone.value = 1
    beast.root.visible = false
    this.marks = Array.from({ length: MARKS }, () => game.effects.floorSign(this.kind.foot === undefined && this.kind.floats ? feather() : print(), 0.085 * clamp(this.kind.wide / 0.75, 0.85, 1.7)))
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
    const body = this.spot ? (this.home ||= { x: this.game.body.x, z: this.game.body.z }) : this.game.body, a = from + (this.random() < 0.5 ? -1 : 1) * this.between(turned), d = this.between(far)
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
    beast.update(go, at, (this.step === 'met' && this.how.mood !== 'busy') || this.step === 'feed' || this.step === 'bye' ? body : null)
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
    if (petAt.act === 'appear') { if (petAt.t < 1.2) return; this.act('idle', 1, petAt); petAt.t = 1.2; play('chirp', { ...petAt, y: 0.4 }, this.petBeast.kind); play('rustle', this.at); buzz(20); game.hud.guide(`${withEnd(pet.name, '이', '가')} 무언가 느꼈어요`, `${withEnd(pet.name, '이', '가')} 보는 쪽으로 몸을 돌려 보세요`); game.hud.call(`${withEnd(pet.name, '이', '가')} 도와줘요`, this.help.text, 'good', 2.2); game.hud.float(game.stage.onScreen(petAt, 0.9), '!', 'love') }
    petAt.yaw = turn(petAt.yaw, angleTo(petAt, this.at), dt * 4)
    if (petAt.t > 2.6) this.begin()
  }
  begin() { this.step = 'seek'; this.sought = this.blocked = 0; this.coming = false; this.best = Infinity; this.leave() }

  seek(dt) {
    const { game, at, petAt } = this, { body, stage, hud, effects } = game, d = dist(body, at), gone = this.rests > 0, near = gone ? (this.spot ? this.near + 0.5 : HUNT.rest) : this.near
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
    if (this.blocked > HUNT.blocked && !this.coming) { this.coming = true; if (!this.spot && !game.save.seen['spot-tip']) { game.save.seen['spot-tip'] = true; game.keep(); hud.call('이쪽으로 오고 있어요', '걷기 어려우면 설정에서 공간을 바꿔 보세요', '', 2.6) } }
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
    const { at, game, pet } = this, here = { x: at.x, z: at.z }
    this.rests--; this.been = true
    game.effects.ring(here, this.colour, 0.8); game.effects.burst({ x: here.x, y: 0.1, z: here.z }, { count: 26, colour: this.colour, speed: 0.9, size: 0.05, life: 0.9, fall: 2, up: 1, spread: 0.3 })
    play('rustle', here); play('chirp', { ...this.petAt, y: 0.4 }, this.petBeast.kind); buzz(60)
    // The first place tells what it is like, so that one can be ready; the second what it eats.
    if (!this.told) { this.told = true; if (this.help.nose) game.hud.call(`${pet.name}: ${TREATS[likes(this.one.species)]} 냄새!`, this.way.trace, 'good', 2.4); else game.hud.call('방금까지 여기 있었어요', this.way.trace, '', 2.2) }
    else { this.taste = true; game.hud.call(`${TREATS[likes(this.one.species)]} 부스러기다!`, '좋아하는 먹이를 알았어요 · 먹이 +10%', 'good', 2.2) }
    Object.assign(at, this.place(angleTo(game.body, here), [0.9, 1.9], this.range))
    this.trail(here); this.begin()
  }

  meet() {
    const { game, at, way } = this, { save } = game
    this.step = 'met'
    at.yaw = angleTo(at, game.body) + (this.random() < 0.5 ? -1 : 1) * this.between([1, 1.9]) // not turned to the player
    this.how = approach(this.one, { near: this.near, touch: this.touch, row: this.row, grade: this.kind.grade, help: this.help, random: this.random, still: this.spot })
    this.how.start(at, game.body)
    this.act(way.act, LENGTH[way.act])
    this.voice = 1.2; this.sounds = 0
    game.hud.arrow(null)
    const fresh = !save.seen[`way-${this.temper}`], who = calledIn(this.one)
    this.lesson = fresh ? 5 : 0 // how this one wants to be met is said for so long, once
    this.how2 = save.seen.taught ? 0 : 2.4 // and, once in all, what the buttons are for
    if (fresh) { save.seen[`way-${this.temper}`] = true; game.keep() }
    game.hud.call(`${who} 발견!`, `${gradeOf(this.one.species).name} · ${way.found}`, 'good', 1.8)
    game.effects.ring(at, this.colour, 1)
    play('knot'); buzz(60)
    const pick = (run) => () => {
      if (game.body.resting) return game.body.wake()
      if (!game.body.steady || this.step !== 'met') return
      if (this.unseen) { play('empty'); return game.hud.call('먼저 돌아보세요', '', '', 0.9) }
      run()
    }
    game.hud.buttons([
      { text: '기습', id: 'strike', main: true, do: pick(() => game.huntFight(this, this.daze)) },
      { text: '먹이', id: 'feed', do: pick(() => this.throwFood()) },
      { text: '보내기', id: 'letgo', do: pick(() => this.letGo()) },
    ])
  }
  // How much the nearness is worth. The last steps count most.
  get nearness() { return this.how?.nearness || 0 }
  worth([least, most]) { return least + (most - least) * this.nearness ** 1.35 }
  get daze() { return this.worth(HUNT.open) + (this.help.daze || 0) }
  get chance() {
    const { save } = this.game, most = HUNT.food[this.kind.grade]
    if (most === HUNT.food[1] && this.taste && this.nearness > 0.9) return 1 // a common one, its favourite, from right beside it
    return clamp(Math.round(((this.help.sweet || 0) + this.worth([most * HUNT.first, most]) + 0.1 * Math.min(3, save.hunt?.fed || 0) + (this.taste || knownTreat(save, this.one.species) ? 0.1 : 0)) * 20) / 20, 0.05, 0.95)
  }

  met(dt) {
    const { at, petAt, game, how } = this, { body, hud, stage } = game
    at.veil = 0
    // The pet keeps out of the way, beside the player and a little behind.
    const a = angleTo(body, at), aside = { x: body.x - Math.cos(a) * 0.85 - Math.sin(a) * 0.35, z: body.z + Math.sin(a) * 0.85 - Math.cos(a) * 0.35 }
    if (dist(petAt, aside) > (petAt.act === 'sit' ? 0.7 : 0.12)) { if (petAt.act === 'sit') this.act('idle', 1, petAt); this.go(dt, petAt, aside, 1.1, 0.1) } else { petAt.yaw = turn(petAt.yaw, angleTo(petAt, at), dt * 5); if (petAt.act !== 'sit') this.act('sit', 9, petAt) }
    const was = how.wary
    for (const e of how.update(dt, body, at)) this.heard(e)
    if (how.wary >= 1) return this.flee()
    if (was < 0.5 && how.wary >= 0.5) { buzz(20); hud.float(stage.onScreen(at, this.high * 2), '!', 'love') }
    if (at.act !== 'idle' && at.t > at.length + 0.4) this.act(how.mood === 'busy' ? this.way.act : 'idle', LENGTH[this.way.act] || 1)
    const p = stage.onScreen(at, this.high)
    this.unseen = this.temper === 'curious' && how.mood === 'creep'
    hud.arrow(this.unseen || p.inside ? null : p) // some of them will not stay in one place
    hud.hold(how.wary) // the ring fills as it grows wary
    this.lesson -= dt
    if (this.how2 > 0 && (this.how2 -= dt) <= 0) { const { save } = game; save.seen.taught = true; game.keep(); hud.call('친구 되는 두 길', '기습은 싸워서, 먹이는 싸우지 않고', '', 2.8) }
    if (this.lesson > 0 && !['look', 'tell', 'tilt'].includes(how.mood)) hud.guide(this.way.found, this.way.first); else hud.guide(...this.words())
    this.offer()
    if ((this.voice -= dt) <= 0) this.murmur()
  }

  // What has just happened with it: heard, felt and seen, so that no one of them is needed.
  heard(e) {
    const { at, game, how, beast } = this, { hud, stage } = game, high = { ...at, y: this.high }, sign = (s) => hud.float(stage.onScreen(at, this.high * 2), s, 'love')
    switch (e) {
      case 'busy': this.act(this.way.act, LENGTH[this.way.act] || 1); break
      case 'pardon': game.hud.call(this.help.name, `${withEnd(this.pet.name, '이', '가')} 달래 줬어요. 조심하세요`, 'good', 1.8); play('purr', { ...this.petAt, y: 0.4 }, this.petBeast.kind); sign('♥'); buzz(60); break
      case 'tell': this.act('idle', 9); play('chirp', high, beast.kind); buzz(20); sign('?'); break
      case 'look': this.act('idle', 9); buzz(60); break
      case 'note': play(`node${[0, 2, 1, 3, 2, 4][how.note % 6]}`, high); sign('♪'); game.effects.ring(at, this.colour, 0.3 + 0.7 * (how.note + 1) / how.notes, 0.6); break // the widest ring is the last note: stop
      case 'come': this.act('idle', 1); break
      case 'tilt': play('chirp', high, beast.kind); buzz(60); sign('?'); break
      case 'same': this.act('happy', 0.9); play('purr', high, beast.kind); sign('♥'); buzz(20); break
      case 'wrong': case 'late': play('whimper', high, beast.kind); buzz(20); sign('…'); break
      case 'hop': this.act('happy', 0.6); play('step', at); if (how.nearness > 0.6) { play('chirp', high, beast.kind); buzz(20) } break
      case 'shy': play('chirp', high, beast.kind); buzz(20); break
      case 'seen': if (how.peeks) { play('knot', high); buzz(20) } break
      case 'side': play('whoosh', high); break
    }
  }
  murmur() {
    const { at, how, beast, temper } = this, high = { ...at, y: this.high }
    if (this.unseen) { // steps behind one's back: the nearer, the quicker. A phone without sound trembles, one without that says so in words.
      this.voice = how.t < 0.5 ? 0.1 : how.nearness > 0.97 ? 0.16 : clamp(0.95 - how.nearness * 0.72, 0.2, 1); if (how.t >= 0.5) { play(this.kind.floats && this.kind.foot === undefined ? 'flap' : 'step', at); play('rustle', at); buzz(15) } return
    }
    this.voice = 2.6
    if (how.mood === 'busy' && temper !== 'singer') play(temper === 'sleepy' ? 'purr' : 'munch', high, beast.kind)
    else if (temper === 'proud') play('growl', high, beast.kind)
    else if (temper === 'cuddly' && how.mood === 'come') play('chirp', high, beast.kind)
  }

  words() {
    const { how, temper } = this, { mood } = how, beside = how.nearness > 0.93
    if (mood === 'look') return ['멈추세요!', temper === 'singer' ? '노래가 다시 시작될 때까지' : '이쪽을 보고 있어요']
    if (mood === 'tell') return ['귀를 쫑긋…', '곧 돌아볼지도 몰라요']
    if (mood === 'tilt') return [`${how.lean > 0 ? '오른쪽' : '왼쪽'}으로 갸웃?`, '폰도 같은 쪽으로 기울여 주세요']
    if (this.unseen) return ['쉿, 오고 있어요', how.nearness > 0.97 ? '바로 곁이에요!' : how.nearness > 0.6 ? '발소리가 가까워요' : '발소리가 빨라지면 돌아봐요']
    if (beside) return ['바로 곁이에요', '지금이에요!']
    switch (temper) {
      case 'singer': return ['노래할 때 걸으세요', '♪'.repeat(how.note + 1) + '·'.repeat(Math.max(0, how.notes - how.note - 1))]
      case 'cuddly': return mood === 'come' ? ['그대로 낮추고 있으세요', '이쪽으로 오고 있어요'] : ['몸을 낮춰 보세요', '서 있으면 커 보여서 무서워해요']
      case 'lively': return mood === 'shy' ? ['쫓아가면 멀어져요', '그 자리에 가만히 서 보세요'] : ['가만히 서 있으세요', how.time > 14 ? '슬슬 싫증을 내요. 다음에 오면 잡아요' : '코앞까지 온 순간을 잡아요']
      case 'curious': return ['안 보는 척해 보세요', '고개를 돌리면 몰래 와요']
      case 'proud': return !how.held ? ['눈을 놓쳤어요!', '화면 가운데에 두세요'] : how.meek ? ['머뭇거리지 마세요', '얕보기 시작해요'] : mood === 'side' ? ['옆으로 비켜요', '눈으로 따라가세요'] : ['눈을 떼지 마세요', '그대로 천천히 다가가요']
    }
    return ['지금 다가가세요', '가까울수록 좋아요']
  }
  // What it would bring to act now, on the buttons themselves.
  offer() {
    const say = (id, text) => { const e = document.getElementById(id); if (e && e.textContent !== text) e.textContent = text }
    say('strike', this.unseen ? '기습 ?' : `기습 · ${this.daze.toFixed(1)}초 기절`)
    say('feed', this.unseen ? '먹이 ?' : `먹이 ${Math.round(this.chance * 100)}%`)
  }

  flee() {
    const { at, game } = this
    this.unseen = false; this.fled++; game.hud.hold(0); game.hud.arrow(null)
    this.step = 'run'
    this.last = { x: at.x, z: at.z }
    this.goal = this.place(angleTo(game.body, at), [0.8, 1.4], this.range)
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
    at.lean = 0; at.veil = clamp((this.ran - 0.5) / 0.7, 0, 1)
    if (this.ran < 1.5) return
    this.ran = 0
    if (this.fled >= HUNT.flights) return this.game.huntOver('fled')
    Object.assign(at, this.goal); at.veil = 1
    this.act('idle'); this.trail(this.last); this.begin()
  }

  // ---- what the player may do -----------------------------------------------------
  throwFood() {
    const { game, at } = this, { body, effects, stage } = game, a = angleTo(at, body), fly = 0.65
    this.mouth = Math.min((this.kind.mouth?.z || 0.15) + 0.2, dist(at, body) - 0.2); this.step = 'feed'; this.odds = this.chance; at.lean = 0; game.hud.arrow(null); game.hud.hold(0)
    game.hud.buttons([]); game.hud.guide('')
    const o = this.food = { mesh: effects.makeFood(this.taste || knownTreat(game.save, this.one.species) ? likes(this.one.species) : 'peach'), x: body.x - Math.sin(a) * 0.35, y: body.y - 0.25, z: body.z - Math.cos(a) * 0.35, t: 0 }
    const to = { x: at.x + Math.sin(a) * this.mouth, z: at.z + Math.cos(a) * this.mouth }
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
    at.lean = 0; this.step = 'bye'; game.hud.arrow(null); game.hud.hold(0)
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
