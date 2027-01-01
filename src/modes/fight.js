// Shows a fight: turns what the rules report into movement, light and sound.
import { buzz } from '../app.js'
import * as THREE from 'three'
import { Fight, RULES } from '../game/fight.js'
import { bodySize, ROARS, strength } from '../game/tricks.js'
import { dist, toRoom } from '../game/math.js'
import { bodyKey, calledIn } from '../game/evolved.js'
import { SPECIES } from '../game/species.js'
import { Beast } from '../view/beast.js'
import { leaning, lifted, nextRing, watches, WAYS } from '../game/attacks.js'
import { play, dullness, setThroat } from '../view/sound.js'
import { withEnd } from '../words.js'
import { LANCE, SPELLS } from '../game/spells.js'
import { THROWS, thrownBy } from '../game/throws.js'

const WARN = {
  charge: ['돌진!', '옆으로 비켜요'],
  sweep: ['꼬리!', '몸을 낮춰요'],
  rocks: ['돌!', '쏘거나 피해요'],
  flash: ['빛!', '안 보이게 딴 데를 봐요'],
  wave: ['땅울림!', '폰을 높이 들어요'],
  hush: ['숨었다', '움직이지도 쏘지도 마요'],
  mend: ['웅크렸다!', '약점을 몰아 쏴요'],
  blade: ['칼바람!', '칼날을 따라 폰을 기울여요'],
  dive: ['날아올랐다!', '그림자에서 비키거나 배를 쏴요'],
  swell: ['물결!', ''],
  creep: ['돌이 됐다!', '안 볼 때만 다가와요'],
  still: ['금이 간다!', '옆으로 비켜서 멈춰요'],
  storm: ['벼락을 부른다!', '밝은 동그라미로 다가가요'],
  trace: ['빛을 그린다!', '화면 가운데로 따라 그려요'],
}
// What it says when it has seen through a habit, and what the player can do about it.
const READ = {
  side: (way, act) => [`늘 ${way > 0 ? '오른쪽' : '왼쪽'}으로 피했어요`, act === 'dive' ? '그림자가 옆으로 와요. 잘 보고 움직여요' : act === 'still' ? '금이 옆으로 와요. 잘 보고 움직여요' : '길이 옆으로 와요. 잘 보고 움직여요'],
  look: (way) => [`늘 ${way > 0 ? '왼쪽' : '오른쪽'}을 봤어요`, '빛이 그쪽으로 따라가요'],
  near: () => ['늘 발밑으로 들어왔어요', '이번엔 발밑에 떨어져요. 들어가지 마요'],
  break: () => ['늘 이 공격을 끊었어요', '이번엔 안 멈춰요. 직접 피해요'],
}
const PARTS = { plate: ['갑옷이에요', '#cfc8bc'], body: ['', '#fff'], core: ['약점!', '#ffb04d'], rock: ['깼다', '#ffd36b'] }

export class FightMode {
  constructor(game, { anchor, level, pet, species = 'bau', variant = 0, form = null, evolved = 0, ready = null, fresh = false, tries = 0, spell = 'spark', cut = null, first = false, room = 'wide', deep = null, boon = null, shadow = false, rush = 1, ease = 1, heard = 0, keen = false, tale = null, met = null, seed = (Math.random() * 1e9) | 0 }) {
    this.game = game
    this.over = 0
    this.variant = variant
    this.steps = 0
    this.warned = new Set()
    this.plans = [] // things to do a little later, in fight time
    this.fight = new Fight({ species, variant, form, evolved, level, anchor, seed, fresh, tries, spell, cut, first, room, ease, heard, keen, tale, rush: rush * ease, ...(deep && { power: deep.power, rush: deep.rush * rush * ease, gifts: deep.gifts, hearts: deep.hearts, bite: deep.bite, dry: deep.dry, keen: deep.keen, knows: shadow ? deep.knows : null }), ...boon, pet: pet && strength(pet) })
    this.gather = null // how far the lance has come while the finger is down
    setThroat(this.fight.kind)
    this.name = shadow ? `${pet ? pet.name : shadow}의 그림자` : calledIn({ species, variant, form })
    game.hud.mute = !!deep?.mute
    game.effects.bolts = game.bolts
    this.beast = ready?.beast || new Beast(species, game.models[bodyKey({ species, evolved })], { variant, form, evolved, wild: true, shadow: !!shadow })
    if (!ready) this.beast.wearPlates(this.fight.foe.plates)
    for (const p of Object.values(this.beast.plates)) p.full = this.fight.plateMax
    // Shots are tested against where the parts are on the screen, not where they stand at rest.
    this.fight.where = (part) => this.beast.partAt(part, game.stage.world)
    this.body.sees = (p) => { const v = game.stage.onScreen(p, p.y); return !v.behind && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95 }
    game.stage.world.add(this.beast.root)
    if (pet) {
      this.petInfo = pet
      this.petBeast = ready?.petBeast || new Beast(pet.species, game.models[bodyKey(pet)], { variant: pet.variant, scale: bodySize(pet), form: pet.form, evolved: pet.evolved, gift: pet.wears })
      game.stage.world.add(this.petBeast.root)
    }
    if (met) { // found, not called: it stands where it was, and was not ready for this
      const { fight } = this
      fight.foe.yaw = met.yaw
      if (fight.pet) Object.assign(fight.pet, met.pet)
      for (const p of Object.values(this.beast.plates)) { p.rise = 0.01; p.group.scale.setScalar(0.01) }
      fight.ambush(met.near, met.open)
      for (const p of Object.keys(this.beast.plates)) if (fight.foe.plates[p] <= 0) this.beast.breakPlate(p)
      this.beast.crack(fight.foe.plates)
    } else game.effects.openHole(anchor, this.beast.glowColour)
    game.effects.heaven.open(shadow ? 'shadow' : species, this.beast.glowColour, anchor, this.body) // a gatekeeper brings its own sky
    game.effects.windColour = this.beast.glowColour
    game.effects.thrown = thrownBy(this.fight.species)
    game.hud.fight(true, { name: deep ? `깊은 문 ${deep.gate} · ${this.name}` : `${this.name} ${level > 1 ? `· ${level}단계` : ''}`.trim(), pet: pet && SPECIES[pet.species].skills })
    game.hud.weapon(this.fight.spell)
    this.show()
  }

  later(seconds, run) { this.plans.push({ at: this.fight.time + seconds, run }) }
  get body() { return this.game.body }

  update(dt) {
    const { fight, game, body } = this
    if (body.steady) fight.update(dt, body)
    this.cutOff = false
    for (const e of fight.drain()) { this.react(e); if (/^pet(Slam|Bolt|Stomp)$/.test(e.type) && e.broke && !e.firm) this.cutOff = true } // says so itself, and it staggers next
    this.plans = this.plans.filter((p) => { if (p.at > fight.time) return true; p.run(); return false })
    // A close dodge slows the monster, not the player.
    const pace = body.steady ? fight.pace : 0
    if (fight.result) { fight.foe.y *= Math.max(0, 1 - dt * 5); fight.foe.tip *= Math.max(0, 1 - dt * 5) } // the rules have stopped: come down gently
    this.beast.update(dt * pace, fight.foe, body)
    this.beast.harden(dt, fight.result ? 0 : fight.stone > 0 ? 1 : fight.foe.act === 'creep' && fight.foe.phase === 'run' && fight.foe.data.watched ? 0.85 : 0)
    if (this.petBeast) this.showPet(body.steady ? dt * (fight.slow > 0 ? RULES.focusSlow : 1) : 0)
    this.footsteps(dt * pace)
    this.gathering(dt)
    game.effects.heaven.calm = game.hud.calm // may be set in a break
    game.effects.update(dt * (body.steady ? 1 : 0), fight, body)
    dullness(!fight.result && (fight.slow > 0 || fight.veil > 0) ? 1 : 0)
    game.stage.lightAt(fight.foe)
    this.show()
    if (fight.result && !this.settled) { this.settled = true; game.settle(this) }
    if (fight.result && (this.over += dt) > (fight.result === 'won' ? 1.8 : 1.4) && !this.told) { this.told = true; game.fightOver(this) }
  }

  show() {
    const { fight, game } = this
    game.hud.state(fight)
    const danger = !!WARN[fight.foe.act] && fight.foe.phase !== 'open', { foe } = fight
    const doing = fight.result ? '' : `${fight.foe.act}:${fight.foe.phase}`, me = this.body
    const ring = foe.act === 'swell' && foe.phase !== 'open' && !fight.result && (foe.phase === 'warn' ? foe.data.rings[0] : nextRing(foe, me))
    if (doing === 'sweep:warn') game.hud.duck(me.duck / RULES.duck)
    else if (doing === 'wave:warn' || (doing === 'wave:run' && (fight.foe.data.reach < dist(me, fight.foe) || (fight.form === 'thorn' && !fight.foe.data.over)))) game.hud.duck(Math.max(0, lifted(fight.foe, me)) / WAYS.wave.lift, true)
    else if (ring) game.hud.duck(ring.high ? me.duck / RULES.duck : Math.max(0, lifted(foe, me)) / WAYS.wave.lift, !ring.high)
    else game.hud.duck(null)
    const cuts = foe.act === 'blade' && foe.phase !== 'open' && !fight.result && fight.target(me) === me, right = cuts && leaning(me, foe.data.slant)
    game.hud.tilt(cuts ? right : null)
    const shaded = foe.act === 'dive' && (foe.phase === 'warn' || foe.phase === 'fall') && foe.data.atMe && !fight.result
    if (doing === 'flash:warn' && fight.target(me) === me) { if (watches(fight, me)) game.hud.guide('아직 보여요', '몬스터가 안 보이게 몸을 돌려요'); else game.hud.guide('그대로!', '빛이 지나갈 때까지') }
    else if (doing === 'charge:warn' && !foe.data.spot && fight.foe.data.read && this.teach) { if (fight.offLane(me) > RULES.lane) game.hud.guide('그대로 있어요', '여기로는 안 와요'); else game.hud.guide('길에서 나와요', '반대쪽으로 한 걸음') }
    else if (doing === 'hush:listen' && fight.target(me) === me) { game.hud.unmark(); game.hud.guide('가만히…', '그림자가 보여도 쏘지 마요') }
    else if (cuts) { if (right) game.hud.guide('그대로!', '칼날이 옆으로 스쳐 가요'); else game.hud.guide(foe.data.slant > 0 ? '폰을 오른쪽으로 기울여요' : '폰을 왼쪽으로 기울여요', '칼날이 화면에 똑바로 서게') }
    else if (foe.act === 'charge' && foe.data.atMe && foe.data.spot && foe.phase !== 'open' && this.teach) { if (dist(me, foe.data.spot) < RULES.bound.reach) game.hud.guide('동그라미에서 나와요', '옆으로 한 걸음'); else game.hud.guide('그대로 있어요', '여기로는 안 떨어져요') }
    else if (shaded) { if (dist(me, foe.data.spot) < WAYS.dive.reach) game.hud.guide('그림자에서 나와요', '배를 쏴서 떨어뜨려도 돼요'); else game.hud.guide('그대로 있어요', '여기로는 안 떨어져요') }
    else if (doing === 'creep:run' && fight.target(me) === me) { if (!foe.data.watched) game.hud.guide('다가오고 있어요', '화살표 쪽으로 얼른 돌아봐요'); else if (this.wisp()) game.hud.guide('혼불을 쏴요', '화살표 쪽에 있어요. 쏘고 바로 돌아봐요'); else game.hud.guide('계속 지켜봐요', '보고 있으면 못 움직여요') }
    else if (doing === 'still:warn' && foe.data.atMe) { if (fight.offLane(me) < WAYS.still.side) game.hud.guide('금에서 비켜요', foe.data.read ? '반대쪽으로 한 걸음' : '옆으로 한 걸음'); else game.hud.guide(foe.data.read ? '그대로 멈춰요' : '이제 멈춰요', '곧 눈을 떠요') }
    else if ((doing === 'still:stare' || doing === 'still:blink') && fight.target(me) === me) { const far = foe.data.at ? dist(me, foe.data.at) / WAYS.still.drift : 0; if (far > 0.55) game.hud.guide('멈춰요!', '움직이면 맞아요'); else game.hud.guide('가만히…', doing === 'still:blink' ? '아직 끝나지 않았어요' : '서서 쏘는 건 괜찮아요') }
    else if ((doing === 'storm:warn' || doing === 'storm:back') && foe.data.atMe && fight.target(me) === me) {
      const near = dist(me, foe) <= foe.data.safe, back = doing === 'storm:back'
      if (near === back) game.hud.guide(back ? '뒤로 물러나요' : '앞으로 다가가요', back ? '이번엔 발밑에 떨어져요' : '밝은 동그라미 안은 안전해요')
      else game.hud.guide('그대로!', back ? '여기로는 안 떨어져요' : `${withEnd(fight.kind.weak, '이', '가')} 드러났어요. 지금 쏴요`)
    } else if (doing === 'trace:warn') game.hud.guide('빛을 잘 봐요', '곧 차례대로 짚어요')
    else if (doing === 'trace:run') game.hud.guide('큰 빛을 화면 가운데로', foe.data.next ? `${foe.data.nodes.length - foe.data.next}개 남았어요` : '차례대로 따라가요')
    else if (ring) game.hud.guide(ring.high ? '몸을 낮춰요' : '폰을 높이 들어요', ring.high ? '물결이 머리 높이로 와요' : '물결이 바닥으로 와요')
    else if (!fight.result && fight.fires.some((r) => r.under && !r.spent)) game.hud.guide('불길에서 나와요', '옆으로 한 걸음')
    else if (!fight.result) { const tip = this.coach(); game.hud.guide(tip?.[0] || '', tip?.[1]) }
    game.hud.beckon(this.beckons())
    const f = fight.foe, sees = (z) => game.stage.onScreen(toRoom(f, { x: 0, y: 0, z }), fight.kind.floats ? f.mid + f.y : 0.4 + f.y)
    const at = sees(0)
    if (sees(0.45).inside || sees(-0.4).inside) at.inside = true // some of it is still in view
    // While hiding from the light or listening, nothing should call the player to turn.
    // The lights of the statue: the arrow goes to one of them while the statue is in view, and back to it from there.
    const light = doing === 'creep:run' && !fight.result && this.wisp(), there = light && game.stage.onScreen(light, light.y)
    const mark = doing === 'trace:run' && foe.data.nodes[foe.data.next], off = mark && game.stage.onScreen(mark, mark.y)
    if (off) return game.hud.arrow(off.inside ? null : off, danger)
    game.hud.arrow(fight.result || doing === 'flash:warn' || doing === 'hush:listen' ? null : there && !there.inside && (at.inside || light.length - light.t < 1.2) ? there : at, danger)
  }

  // The light that strikes next.
  wisp() { return this.fight.rocks.filter((r) => r.wisp).sort((a, b) => a.length - a.t - (b.length - b.t))[0] }

  // The first fights say what to do, one thing at a time, and each only until it has been done once.
  coach() {
    const { fight } = this, { seen, wins } = this.game.save, { stats, foe, kind } = fight
    if (wins > 0 || foe.act === 'appear' || foe.act === 'stagger') return null
    if (WARN[foe.act] && foe.phase !== 'open') return null // now there is only one thing to think of
    if (fight.energy < 1) return ['잠깐 쉬면 마력이 차요', '원 둘레의 칸이 마력이에요']
    if (!seen.aim) { if (stats.core + stats.plate + stats.body < 3) return ['원을 몬스터에 맞춰요', '그리고 화면을 누르면 쏴요']; seen.aim = true }
    if (stats.core > 0) seen.core = true
    if (!seen.core && foe.act === 'circle') return [`${withEnd(kind.weak, '을', '를')} 노려요`, '돌진을 피하면 뒤쪽이 드러나요']
    return null
  }

  // The first time at the player's side, the button of the pet lights up at the moment it is good for.
  beckons() {
    const { fight, body } = this, { seen } = this.game.save, { pet, foe } = fight
    if (!pet || fight.result || !body.steady || pet.act !== 'follow') return null
    if (!seen['used-slam'] && pet.skills[1] === 'slam' && pet.slamWait <= 0 && foe.act === 'charge' && foe.phase === 'warn') return 'slam'
    if (!seen['used-taunt'] && pet.skills[0] === 'taunt' && pet.tauntWait <= 0 && foe.act === 'circle' && fight.time > 5) return 'taunt'
    return null
  }

  showPet(dt) {
    const p = this.fight.pet, won = this.fight.result === 'won'
    const crouch = (p.act === 'slam' && p.t <= 0.4) || (p.act === 'lift' && p.t <= 0.35) || (p.act === 'stomp' && p.t <= 0.35) || p.act === 'bolt', hidden = p.act === 'ambush' && p.t < 1, leap = p.act === 'stomp' && p.t > 0.35
    if (p.act === 'stomp' && !leap) this.leap = Math.max(0.6, dist(p, this.fight.foe) - 0.4)
    const over = leap ? 1 - Math.min(1, Math.max(0, dist(p, this.fight.foe) - 0.4) / this.leap) : 0
    const act = won ? 'happy' : crouch ? 'charge' : hidden ? 'hush' : { follow: 'idle', taunt: 'taunt', slam: 'slam', ambush: 'slam', blind: 'flash', veil: 'sing', lift: 'slam', petrify: 'gaze', stomp: 'leap', surge: 'rear' }[p.act]
    this.petBeast.update(dt, { x: p.x, z: p.z, y: Math.sin(over * Math.PI) * 0.5, yaw: p.yaw, speed: p.speed || 0, act, phase: crouch || hidden || act === 'flash' ? 'warn' : '', t: leap ? over : p.t, length: crouch ? 0.4 : act === 'flash' || act === 'sing' ? 0.5 : 1, calm: act !== 'flash' && act !== 'gaze' }, this.fight.foe)
  }

  footsteps(dt) {
    const f = this.fight.foe
    if (this.fight.result) return
    this.steps += f.speed * dt
    if (this.steps > (this.fight.kind.floats ? 0.7 : 0.24)) { this.steps = 0; play(this.fight.kind.floats ? 'flap' : f.act === 'hush' ? 'rustle' : 'step', { x: f.x, y: this.fight.kind.mid || 0, z: f.z }) }
  }

  tap() {
    const { fight, game, body } = this
    if (!body.steady) return
    if (fight.spell === 'lance' && !fight.result) { this.gather ??= 0; return } // flies when the finger lets go
    this.shoot()
  }

  // The finger has let go of the screen.
  release() {
    const { gather } = this
    if (gather === null) return
    if (!this.body.steady && !this.body.away && !this.body.resting) { this.loosed = true; return } // the place is unsure for a moment: it flies right after
    this.drop()
    if (this.body.steady) this.shoot(gather)
  }
  cancel() { this.drop() } // the touch was taken away: by a call, or by the edge of the screen
  drop() { this.gather = null; this.loosed = false; this.game.hud.hold(0); this.game.effects.glimpse(null) }

  gathering(dt) {
    const { fight, game, body } = this
    if (this.gather === null) return
    if (fight.result || body.away || body.resting) return this.drop()
    if (!body.steady) return
    if (this.loosed) return this.release()
    const before = this.gather
    if (fight.brim) this.gather = 1
    else if (fight.energy >= SPELLS.lance.cost || fight.boundless) this.gather = Math.min(1, before + dt / LANCE.gather)
    if (before < 1 && this.gather >= 1) { play('gathered'); buzz(30) }
    game.hud.hold(this.gather)
    game.effects.glimpse(fight.coreOpen ? this.beast.partAt(fight.chest, game.stage.world) : null, this.gather, this.beast.glowColour)
  }

  shoot(gathered = 0) {
    const { fight, game, body } = this, d = game.stage.look()
    const hit = fight.shoot({ x: body.x, y: body.y, z: body.z }, d, gathered)
    if (!hit) return
    if (fight.spell === 'lance') this.practice(hit)
    // Starts low on the right, like something held in the hand.
    const from = new THREE.Vector3(body.x + d.x * 0.45 - d.z * 0.09, body.y + d.y * 0.45 - 0.17, body.z + d.z * 0.45 + d.x * 0.09)
    if (hit.rays) { for (const r of hit.rays) game.effects.shot(from, r.t > 6 ? { x: from.x + (r.at.x - from.x) * 0.45, y: from.y + (r.at.y - from.y) * 0.45, z: from.z + (r.at.z - from.z) * 0.45 } : r.at, hit.strong, 0.7); return play('scatter') }
    if (hit.part === 'floor') { game.effects.shot(from, hit.at, false, 0.8); return play('shoot') }
    game.effects.shot(from, hit.at, hit.strong || hit.lance, hit.lance ? 2 : 1)
    play(hit.lance ? 'lance' : hit.strong ? 'strong' : 'shoot')
  }

  // The lance is held and let go. Whoever goes on tapping, as with the ember, is told so while there is still time.
  practice(hit) {
    const s = this.fight.stats
    if (hit.lance) { s.full++; return }
    if (hit.part === 'rock') return // a stone in the air is well shot with a tap
    s.quick++
    if (s.quick % 8 === 0 && s.quick > 4 * s.full && s.quick < 30) this.game.hud.call('누르고 있어요', '빛이 다 모이면 손을 떼세요', 'power', 2)
  }

  react(e) {
    const { fight, game, body } = this
    const { hud, effects } = game
    const foe = fight.foe
    const here = { x: foe.x, y: (fight.kind.mid || 0.45) + foe.y, z: foe.z }
    switch (e.type) {
      case 'act': return this.actStarted(e, here)
      case 'lane': effects.showLane(e); play('locked', here); break
      case 'read': {
        const [what, how] = READ[e.habit](e.way, e.act), first = !game.save.seen.read
        this.teach ||= first
        effects.seen(first ? 1.9 : 1.5, this.beast.glowColour); effects.warded = e.habit === 'break'
        this.known = e.habit; hud.call(first ? '버릇을 읽혔다!' : '읽혔다!', first ? how : what, 'read', 1.7); play('read', here); game.save.seen.read = true
        break
      }
      case 'braced': effects.ring(here, this.beast.glowColour, 1.4); play('plate', here); hud.call('버텼다!', '늘 하던 대로는 안 통해요', 'warn', 1.4); break
      case 'fooled': effects.warded = false; effects.ring(here, 0x7fe9ff, 1.5); effects.burst(here, { count: 34, colour: 0x7fe9ff, speed: 2.2, size: 0.05, life: 0.6 }); play('perfect'); hud.call('허를 찔렀다!', '다음 세 발이 강해요', 'power', 1.5); break
      case 'rock': play('throw', here); break
      case 'rockLand': play('rockLand', e); effects.dust(e, 8, 0.14); break
      case 'rockBreak': if (e.wisp) { play('burst', e.at); effects.burst(e.at, { count: 34, colour: this.beast.glowColour, speed: 1.9, size: 0.06, life: 0.6, fall: -0.2 }); hud.mark('껐다', '#ffd36b'); break } play('rockBreak', e.at); effects.burst(e.at, { count: 22, colour: THROWS[effects.thrown].chips, speed: 1.5, size: 0.06 }); hud.mark(...PARTS.rock); break
      case 'shot': if (e.hit.part === 'miss') break; if (e.hit.part !== 'rock') { const [word, colour] = PARTS[e.hit.part]; if (word) hud.mark(word, colour) } break
      case 'wound':
        if (e.at) hud.pop(game.stage.onScreen(e.at, e.at.y), e.amount, e.part === 'core' || e.part === 'echo' ? 'core' : e.part === 'plate' ? 'plate' : e.part === 'body' ? '' : 'side')
        if (e.part === 'echo') { this.beast.hit('core', true); effects.burst(e.at, { count: 60, colour: this.petBeast.glowColour, speed: 2.8, size: 0.07, life: 0.8 }); effects.ring(here, this.petBeast.glowColour, 2, 0.8); play('echo', here); hud.call('메아리!', '장막 안의 상처가 다시 울려요', 'power', 1.4); break }
        if (e.part === 'fire') { effects.burst(e.at, { count: 12, colour: 0xff7a2a, speed: 1.2, size: 0.05, life: 0.6, fall: -0.6 }); break }
        if (e.part === 'snare') { this.beast.hit('core', true); break }
        if (e.one) { // one of the five of a burst: together they make one noise
          if (this.heard !== fight.stats.shots) { this.heard = fight.stats.shots; this.beast.hit(e.part, e.strong); play(e.part, e.at) }
          effects.burst(e.at, { count: 5, colour: e.part === 'core' ? 0xffa63d : 0xffe0b0, speed: 1.6, size: 0.04, life: 0.35 })
          if (e.part === 'plate') this.beast.crack(foe.plates)
          break
        }
        this.beast.hit(e.part, e.strong)
        if (e.part === 'core') effects.burst(e.at, { count: 24, colour: 0xffa63d, speed: 2.1, size: 0.055 })
        else effects.burst(e.at, e.part === 'plate' ? { count: 9, colour: 0xd6cdbd, speed: 1.3, size: 0.03, life: 0.3 } : { count: 10, colour: 0xffe0b0, speed: 1.1, size: 0.035, life: 0.35 })
        play(e.part, e.at)
        if (e.part === 'plate') this.beast.crack(foe.plates)
        break
      case 'break': {
        const pieces = this.beast.breakPlate(e.plate)
        effects.throwPieces(pieces, foe)
        effects.burst(e.at, { count: 40, colour: 0xb8ab99, speed: 2.4, size: 0.07, life: 0.7 })
        play('crack', here)
        hud.call('갑옷이 깨졌다', '지금 쏴요', 'good')
        break
      }
      case 'stagger': effects.calmRings(); play('pain', here); if (this.fell) this.fell = false; else if (e.length >= RULES.stagger && !foe.data.toss && !this.cutOff) hud.call('비틀거린다', `${fight.kind.weak}을 노려요`, 'good'); break
      case 'hurt': game.bleed(); hud.hurt(); play('hurt'); buzz(120); if (e.hearts > 0 && e.hearts <= fight.bite) hud.call('조심해요', e.hearts === 1 ? '하트가 하나 남았어요' : '한 번 더 맞으면 쓰러져요', 'warn told'); break
      case 'dodge':
        if (e.perfect) { play('perfect'); hud.call('아슬아슬!', fight.brim ? '다음 세 번은 모으지 않아도 돼요' : `다음 ${fight.focus > 3 ? '다섯' : '세'} 발이 강해요`, 'power') } else { play('dodge'); hud.mark('피했다', '#58e0a0') }
        break
      case 'empty': play('empty'); break
      case 'warm': play('gathered'); hud.mark(`달아오름 +${e.more}%`, '#ffb45a'); break
      case 'spite': hud.mark('되갚기!', '#ffb45a'); break
      case 'knot': play('knot', { ...e.snare, y: 0 }); break
      case 'snared': play('burst', e.at); effects.burst(e.at, { count: 40, colour: 0x7dffb0, speed: 2.4, size: 0.06, life: 0.7 }); effects.ring(e.at, 0x7dffb0, 1.3); hud.call(e.run ? '덫에 걸려 멈췄다!' : '덫이 터졌다', e.run ? '지금 쏴요' : '', 'good', 1.2); break
      case 'petNip': play(e.force > 1 ? 'thud' : 'body', here); effects.burst(here, { count: 8 * Math.min(5, e.force), colour: fight.heat > 0 ? 0xff7a2a : 0xffe0b0, speed: 1 + Math.min(5, e.force) * 0.2 }); break
      case 'petTear': { const p = this.beast.plates[e.plate]; this.beast.crack(foe.plates); if (p) effects.burst({ ...here, y: 0.55 }, { count: 12, colour: 0xb8ab99, speed: 1.6, size: 0.04 }); play('plate', here); break }
      case 'petGuard': play('thud', { ...fight.pet, y: 0.3 }); buzz(60); effects.ring(body, 0x58e0a0, 0.9); hud.call(`${withEnd(this.petInfo.name, '이', '가')} 막았다`, '', 'good'); break
      case 'flash': play('burst', here); hud.white(watches(fight, body) && fight.target(body) === body ? 1 : 0.3); break
      case 'wave': effects.wave(e, this.beast.glowColour); effects.dust(here, 24); play('stomp', here); break
      case 'again': this.repeat = true; break
      case 'wisp': play('wisp', e.rock); break
      case 'wispBurst': play('burst', e); effects.burst(e, { count: 40, colour: this.beast.glowColour, speed: 3, size: 0.06, life: 0.5, fall: 0 }); break
      case 'watched': play('grind', here); if (!e.seen) play('growl', here); break
      case 'swipe': play('roar', here); effects.dust(here, 16); break
      case 'crack': effects.showRift(e, this.beast.glowColour); play('stomp', here); play('tremble', here); effects.dust(here, 18); break
      case 'split': effects.openRift(e, this.beast.glowColour); play('crack', { x: e.from.x + Math.sin(e.yaw) * e.run * 0.7, y: 0.05, z: e.from.z + Math.cos(e.yaw) * e.run * 0.7 }); break
      case 'caught': hud.call('움직였다!', '눈을 뜬 동안에는 멈춰요', 'warn', 1.3); break
      case 'clouds': effects.storm.clouds(e, this.beast.glowColour); if (e.back) play('static', here); break
      case 'thunder': effects.storm.thunder(e, this.beast.glowColour); effects.heaven.flash(1); play('thunder', here); hud.white(0.4); buzz([40, 30, 90]); effects.dust(here, 20); break
      case 'sign': effects.storm.showSign(e, this.beast.glowColour); play('static', here); break
      case 'node': play(`node${Math.min(4, e.i)}`, e.node); buzz(18); effects.burst(e.node, { count: 9, colour: this.beast.glowColour, speed: 0.9, size: 0.035, life: 0.4, fall: 0 }); break
      case 'traced': this.repeat = false; effects.storm.endSign(true, { x: foe.x, y: fight.kind.mid + 0.3, z: foe.z }); play('thunder', here); play('perfect'); hud.white(0.3); hud.call('되돌려 보냈다!', '마력이 가득 찼어요. 지금 쏴요', 'power', 1.6); break
      case 'signBurst': effects.storm.endSign(false); for (const n of e.nodes) effects.storm.bolt(n, { x: body.x, y: 0.4, z: body.z }, this.beast.glowColour, { wide: 0.008, wild: 0.2, steps: 5, life: 0.24 }); play('thunder', here); break
      case 'petRear': play('snarl', { ...fight.pet, y: 0.6 }, this.petBeast.kind); play('static', fight.pet); break
      case 'petSurge': { const p = { ...fight.pet, y: 0.75 }; effects.storm.bolt(p, { x: body.x, y: body.y - 0.45, z: body.z }, this.petBeast.glowColour, { wide: 0.01, wild: 0.24 }); play('zap', p); play('gathered'); effects.ring(body, this.petBeast.glowColour, 0.9); hud.call('충전!', '지금은 마력이 줄지 않아요', 'power', 1.2); break }
      case 'unsurge': play('fade'); break
      case 'skyBolt': effects.storm.bolt({ x: e.at.x + (Math.random() - 0.5) * 0.8, y: 2.8, z: e.at.z + (Math.random() - 0.5) * 0.8 }, e.at, this.petBeast.glowColour, { wide: 0.018 }); play('zap', e.at); play('thud', here); this.beast.hit('core', true); this.beast.crack(foe.plates); effects.burst(e.at, { count: 26, colour: this.petBeast.glowColour, speed: 2.4, size: 0.05, life: 0.5 }); break
      case 'petBolt': { const y = 0.5, p = fight.pet; effects.storm.bolt({ ...e.from, y }, e.at, this.petBeast.glowColour, { wide: 0.02, wild: 0.3 }); effects.storm.bolt(e.at, { x: p.x, y, z: p.z }, this.petBeast.glowColour, { wide: 0.02, wild: 0.3 }); effects.burst({ ...e.from, y }, { count: 18, colour: this.petBeast.glowColour, speed: 1.4, size: 0.05, life: 0.5 }); effects.ring(here, this.petBeast.glowColour, 1.3); play('zap', here); play('thud', here); if (e.broke) hud.call('끊었다!', p.form === 'rune' ? '충전이 바로 돌아왔어요' : `${fight.kind.weak}을 노려요`, 'good'); break }
      case 'petGaze': play('growl', { ...fight.pet, y: 0.5 }, this.petBeast.kind); break
      case 'petStone': effects.ring(here, this.petBeast.glowColour, 1.4); effects.burst(here, { count: 30, colour: 0xc9c2b6, speed: 0.8, size: 0.05, life: 0.9, spread: 0.6 }); play('grind', here); play('glare', here); hud.call('굳었다!', fight.coreOpen ? `${fight.kind.weak}이 드러난 채예요` : '갑옷이 잘 깨져요', 'good', 1.4); break
      case 'unstone': effects.burst(here, { count: 26, colour: 0xb8ab99, speed: 1.6, size: 0.05, life: 0.6, spread: 0.4 }); play('rockBreak', here); break
      case 'petStomp': play('stomp', here); play('plate', here); effects.dust(here, 28); effects.ring(here, this.petBeast.glowColour, 1.5); this.beast.crack(foe.plates); if (e.broke) hud.call('끊었다!', `${fight.kind.weak}을 노려요`, 'good'); break
      case 'blade': play('slice', here); break
      case 'landing': if (e.leg) play('locked', { x: e.spot.x, y: 0.1, z: e.spot.z }); break
      case 'landed': play('thud', here); effects.dust(e, 14); effects.ring({ x: e.x, y: 0.02, z: e.z }, this.beast.glowColour, 0.6, 0.4); break
      case 'feint': play('skid', here); effects.dust(here, 14); hud.call('속임수!', '또 와요, 한 번 더 비켜요', 'warn', 1.2); break
      case 'shadow': play('locked', { x: e.at.x, y: 0.1, z: e.at.z }); break
      case 'crash': play('stomp', { ...e, y: 0 }); play('skid', { ...e, y: 0 }); effects.dust(e, 34); effects.ring(e, this.beast.glowColour, 1.5); break
      case 'felled': this.fell = true; play('thud', here); effects.burst(here, { count: 40, colour: this.beast.glowColour, speed: 2.4, size: 0.06, life: 0.7 }); hud.call('떨어뜨렸다!', '지금 배를 쏴요', 'power', 1.5); break
      case 'swell': effects.wave({ ...e, y: e.high ? body.stand - 0.03 : 0.07 }, this.beast.glowColour); play('swell', here); if (e.wall) effects.turnedBack = () => { play('swell', here); hud.mark('돌아온다!', '#ffd36b') }; break
      case 'petSing': play('song', { ...fight.pet, y: 0.8 }); break
      case 'petVeil': effects.shroud.material.color.copy(this.petBeast.glowColour).lerp(new THREE.Color(0xffffff), 0.3); effects.ring(here, this.petBeast.glowColour, 1.5); effects.burst(here, { count: 36, colour: this.petBeast.glowColour, speed: 0.7, size: 0.05, life: 1.4, fall: -0.05, spread: 0.7 }); play('fade', here); hud.call('시간이 느려졌다', '천천히 보고 피해요', 'good', 1.5); break
      case 'unveil': if (!e.echo) play('fade', here); break
      case 'petLift': play('thud', here); play('whoosh', here); effects.dust(here, 24); effects.ring(here, this.petBeast.glowColour, 1.3); if (!e.firm) hud.call(e.broke ? '띄웠다!' : '살짝 띄웠다', fight.pet.form === 'storm' ? '어디든 약점이에요' : `${fight.kind.weak}을 노려요`, 'good', 1.3); break
      case 'fire': effects.light(e.fire); play('burst', here); break
      case 'mended': this.beast.mend(foe.plates); this.beast.crack(foe.plates); play('crack', here); play('growl', here); effects.dust(here, 30); effects.ring(here, 0xb8ab99, 1); hud.call('갑옷이 돌아왔다', '', 'warn', 1.3); break
      case 'pounce': play('roar', here); effects.dust(here, 14); break
      case 'spark': play('ready'); hud.mark('불똥!', '#ffb04d'); break
      case 'turn': hud.call('또 돌진!', '한 번 더 비켜요', 'warn', 1.2); play('skid', here); effects.dust(here, 14); break
      case 'petRoar': { const p = { ...fight.pet, y: 0.6 }, tone = this.petBeast.glowColour; play('roar', p, this.petBeast.kind); play('stomp', p); buzz(80); hud.white(0.2); effects.ring(p, tone, 2.4); effects.ring(here, tone, 1.6); effects.burst(p, { count: 50, colour: tone, speed: 2.4, size: 0.06, life: 0.8 }); effects.storm.bolt(p, { ...here, y: 0.6 }, tone, { wide: 0.02, wild: 0.2 }); this.beast.crack(foe.plates); hud.call(`${ROARS[e.how][0]}!`, e.how !== 'taunt' || e.burst > 1 ? ROARS[e.how][1] : e.burst ? '갑옷이 터졌어요' : '마력이 가득 찼어요', 'power', 1.6); break }
      case 'petTaunt': play('snarl', { ...fight.pet, y: 0.3 }, this.petBeast.kind); hud.call(this.petInfo.name, '시선을 끌고 있어요', 'good'); break
      case 'petGlow': play('chirp', { ...fight.pet, y: 0.4 }, this.petBeast.kind); break
      case 'petFlash': { const p = { ...fight.pet, y: 0.45 }; play('burst', p); hud.white(0.35); effects.burst(p, { count: 40, colour: this.petBeast.glowColour, speed: 2.6, size: 0.06, life: 0.6 }); effects.ring(here, this.petBeast.glowColour, 1.3); hud.call('눈이 멀었다!', fight.boundless ? '마력이 줄지 않아요' : '지금 마음껏 쏴요', 'good', 1.6); break }
      case 'petHide': play('fade', { ...fight.pet, y: 0.4 }); effects.dust(fight.pet, 6, 0.1); break
      case 'petBite': play('roar', here, this.petBeast.kind); play('thud', here); effects.dust(here, 16); effects.ring(here, this.petBeast.glowColour); if (e.first) hud.call(e.off ? '빈틈을 물었다!' : '물었다', e.off ? '세 배로 아파요' : '', 'good', 1); break
      case 'petWall': play('thud', here); play('crack', { ...fight.pet, y: 0.4 }); effects.dust(fight.pet, 24); effects.ring(fight.pet, 0xd6cdbd, 1.2); hud.call('부딪혔다!', e.healed ? '하트가 하나 돌아왔어요' : '지금 쏴요', 'good', 1.5); break
      case 'burn': play('burst', here); effects.burst(here, { count: 46, colour: 0xff7a2a, speed: 2, size: 0.07, life: 0.8, fall: -0.4 }); break
      case 'petCharge': play('charge', { ...fight.pet, y: 0.3 }, this.petBeast.kind); break
      case 'petSlam': play('thud', here); effects.dust(here, 22); effects.ring(here, 0xffc070); if (e.broke) hud.call('끊었다!', `${fight.kind.weak}을 노려요`, 'good'); break
      case 'won': effects.calmRings(); effects.heaven.close()
        for (const p of Object.keys(this.beast.plates)) effects.throwPieces(this.beast.breakPlate(p), foe) // the rest of the armour crumbles
        play('crack', here); play('roar', here); play('whimper', here); effects.dust(here, 26); hud.guide(''); hud.call('이겼다!', '', 'good', 1.8); play('perfect'); effects.cheer(here, this.beast.glowColour); break
      case 'lost': effects.calmRings(); effects.heaven.close(); play('lost'); hud.guide(''); hud.call('쓰러졌다', '', 'warn told', 1.4); break
    }
  }

  actStarted({ act, phase }, here) {
    const { hud, effects, save } = this.game
    if (!this.fight.braced) effects.warded = false
    if (!WARN[act]) this.known = null // whatever it had read came to nothing
    if (act === 'appear') { play('dig', here); effects.dust(here, 30); this.later(1.3, () => { play('roar', here); effects.closeHole() }); return }
    const first = !save.seen[act] && WARN[act]
    const early = (act === 'charge' && phase === 'aim') || (act === 'dive' && phase === 'rise')
    if (WARN[act] && (phase === 'warn' || early)) {
      const known = this.known
      const later = act === 'charge' && (this.fight.foe.data.short || (this.fight.foe.data.spot && !this.fight.foe.data.final)) // it is the last run that knows better
      if (known) this.known = early || later ? known : null // the sign is being read: no second call over it
      if (act === 'blade' && this.fight.foe.data.left < (this.blades ?? 0)) { this.blades = this.fight.foe.data.left; play('flap', here); return } // the next of the same bunch
      if (act === 'blade') this.blades = this.fight.foe.data.left
      if (known && act !== 'charge' && act !== 'dive' && !(act === 'still' && known === 'side')) { play('snarl', here); return }
      if (act === 'swell') { const high = this.fight.foe.data.rings?.[0].high; hud.call(high ? '높은 물결!' : '낮은 물결!', high ? '몸을 낮춰요' : '폰을 높이 들어요', 'warn', 1.2) }
      else if (act === 'dive' && phase === 'warn') { if (known === 'side') hud.call('그림자가 옆에 있어요', '', 'warn', 1.2) }
      else if (act === 'still' && known === 'side') hud.call('금이 간다!', '금이 옆에 있어요', 'warn', 1.2)
      else if (act === 'charge' && phase === 'warn' && this.fight.foe.data.spot) { const { leg, final } = this.fight.foe.data; if (leg) hud.call(known === 'side' && final ? '동그라미가 옆에 있어요' : leg === 1 ? '깡충!' : '한 번 더!', known === 'side' && final ? '' : '동그라미에서 나와요', 'warn', 1.1) }
      else if (known === 'side' && phase === 'warn' && !later) hud.call('돌진!', '길이 옆에 있어요', 'warn', 1.2)
      else if (this.repeat) hud.call('한 번 더!', { dive: '또 내려와요', still: '또 비켜서 멈춰요', trace: '이번엔 거꾸로예요' }[act] || '아직 보지 마요', 'warn', 1.2)
      else if (phase === 'warn' || act !== 'charge') hud.call(act === 'sweep' && this.fight.kind.hops ? '휘돌기!' : act === 'rocks' ? `${THROWS[effects.thrown].name}!` : WARN[act][0], act === 'wave' && this.fight.form === 'thorn' ? '두 번 와요, 오래 들고 있어요' : WARN[act][1], 'warn', 1.2)
      this.repeat = false
      if (first) this.warned.add(act)
      if (act === 'dive' && phase === 'warn') return play('growl', here)
      play({ rocks: 'growl', flash: 'glare', hush: 'fade', dive: 'whoosh', creep: 'grind', still: 'growl', storm: 'roar', trace: 'growl' }[act] || 'snarl', here)
    } else if (act === 'charge' && phase === 'run' && this.fight.foe.data.spot) play('whoosh', here)
    else if (act === 'charge' && phase === 'run') { play('charge', here); effects.dust(here, 18) }
    else if (act === 'charge' && phase === 'open') { play('skid', here); effects.dust(here, 14); hud.mark('지금!', '#ffb04d') }
    else if (act === 'still' && phase === 'stare') { this.repeat = false; effects.seen(0.7, this.beast.glowColour); play('read', here) }
    else if (act === 'still' && phase === 'blink') { this.repeat = false; hud.call('한 번 더!', '아직 움직이지 마요', 'warn', 1.1) }
    else if (act === 'storm' && phase === 'back') { this.repeat = false; this.known = null; if (this.fight.foe.data.read) hud.call('발밑을 노린다!', '들어가지 말고 있던 자리에 있어요', 'warn', 1.4); else hud.call('한 번 더!', '이번엔 발밑이에요. 물러나요', 'warn', 1.2) }
    else if (act === 'sweep' && phase === 'open') play('whoosh', here)
    else if (act === 'hush' && phase === 'open') { hud.call('찾았다!', '지금 가슴을 쏴요', 'good'); play('growl', here) }
    else if (['flash', 'blade', 'dive', 'swell', 'creep', 'still', 'storm'].includes(act) && phase === 'open') hud.mark('지금!', '#ffb04d')
    else if (act === 'dive' && phase === 'fall') play('whoosh', here)
    if (phase === 'open' && this.warned.delete(act)) save.seen[act] = true
  }

  dispose() {
    this.drop()
    this.game.hud.beckon(null)
    this.game.effects.heaven.close()
    this.game.effects.closeHole() // left before the monster was all the way out
    this.game.effects.warded = false; this.game.effects.eyeLeft = 0
    this.beast?.dispose()
    this.petBeast?.dispose()
    this.game.hud.fight(false)
    dullness(0)
  }
}
