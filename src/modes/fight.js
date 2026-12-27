// Shows a fight: turns what the rules report into movement, light and sound.
import * as THREE from 'three'
import { Fight, RULES } from '../game/fight.js'
import { bodySize, strength } from '../game/tricks.js'
import { dist, toRoom } from '../game/math.js'
import { calledIn, SPECIES } from '../game/species.js'
import { Beast } from '../view/beast.js'
import { lifted, watches, WAYS } from '../game/attacks.js'
import { play, dullness, setThroat } from '../view/sound.js'
import { withEnd } from '../words.js'

const WARN = {
  charge: ['돌진!', '옆으로 비켜요'],
  sweep: ['꼬리!', '몸을 낮춰요'],
  rocks: ['돌!', '쏘거나 피해요'],
  flash: ['빛!', '안 보이게 딴 데를 봐요'],
  wave: ['땅울림!', '폰을 높이 들어요'],
  hush: ['숨었다', '움직이지도 쏘지도 마요'],
  mend: ['웅크렸다!', '약점을 몰아 쏴요'],
}
// What it says when it has seen through a habit, and what the player can do about it.
const READ = {
  side: (way) => [`늘 ${way > 0 ? '오른쪽' : '왼쪽'}으로 피했어요`, '길이 옆으로 와요. 잘 보고 움직여요'],
  look: (way) => [`늘 ${way > 0 ? '왼쪽' : '오른쪽'}을 봤어요`, '빛이 그쪽으로 따라가요'],
  break: () => ['늘 이 공격을 끊었어요', '이번엔 안 멈춰요. 직접 피해요'],
}
const PARTS = { plate: ['딱딱해', '#cfc8bc'], body: ['', '#fff'], core: ['약점!', '#ffb04d'], rock: ['깼다', '#ffd36b'] }

export class FightMode {
  constructor(game, { anchor, level, pet, species = 'bau', variant = 0, form = null, ready = null, fresh = false, tries = 0, seed = (Math.random() * 1e9) | 0 }) {
    this.game = game
    this.over = 0
    this.variant = variant
    this.steps = 0
    this.warned = new Set()
    this.plans = [] // things to do a little later, in fight time
    this.fight = new Fight({ species, variant, form, level, anchor, seed, fresh, tries, pet: pet && strength(pet) })
    setThroat(this.fight.kind.throat)
    this.name = calledIn({ species, variant, form })
    this.beast = ready?.beast || new Beast(species, game.models[species], { variant, form, wild: true })
    if (!ready) this.beast.wearPlates(this.fight.foe.plates)
    for (const p of Object.values(this.beast.plates)) p.full = this.fight.plateMax
    // Shots are tested against where the parts are on the screen, not where they stand at rest.
    this.fight.where = (part) => this.beast.partAt(part, game.stage.world)
    this.body.sees = (p) => { const v = game.stage.onScreen(p, p.y); return !v.behind && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95 }
    game.stage.world.add(this.beast.root)
    if (pet) {
      this.petInfo = pet
      this.petBeast = ready?.petBeast || new Beast(pet.species, game.models[pet.species], { variant: pet.variant, scale: bodySize(pet), form: pet.form })
      game.stage.world.add(this.petBeast.root)
    }
    game.effects.openHole(anchor, this.beast.glowColour)
    game.hud.fight(true, { name: `${this.name} ${level > 1 ? `· ${level}단계` : ''}`.trim(), pet: pet && SPECIES[pet.species].skills })
    this.show()
  }

  later(seconds, run) { this.plans.push({ at: this.fight.time + seconds, run }) }
  get body() { return this.game.body }

  update(dt) {
    const { fight, game, body } = this
    if (body.steady) fight.update(dt, body)
    for (const e of fight.drain()) this.react(e)
    this.plans = this.plans.filter((p) => { if (p.at > fight.time) return true; p.run(); return false })
    // A close dodge slows the monster, not the player.
    const pace = body.steady ? (fight.slow > 0 ? RULES.focusSlow : 1) : 0
    this.beast.update(dt * pace, fight.foe, body)
    if (this.petBeast) this.showPet(dt * pace)
    this.footsteps(dt * pace)
    game.effects.update(dt * (body.steady ? 1 : 0), fight, body)
    dullness(fight.slow > 0 ? 1 : 0)
    game.stage.lightAt(fight.foe)
    this.show()
    if (fight.result && (this.over += dt) > (fight.result === 'won' ? 1.8 : 1.4) && !this.told) { this.told = true; game.fightOver(this) }
  }

  show() {
    const { fight, game } = this
    game.hud.state(fight)
    const danger = !!WARN[fight.foe.act] && fight.foe.phase !== 'open'
    const doing = fight.result ? '' : `${fight.foe.act}:${fight.foe.phase}`, me = this.body
    if (doing === 'sweep:warn') game.hud.duck(me.duck / RULES.duck)
    else if (doing === 'wave:warn' || (doing === 'wave:run' && (fight.foe.data.reach < dist(me, fight.foe) || (fight.form === 'thorn' && !fight.foe.data.over)))) game.hud.duck(Math.max(0, lifted(fight.foe, me)) / WAYS.wave.lift, true)
    else game.hud.duck(null)
    if (doing === 'flash:warn' && fight.target(me) === me) { if (watches(fight, me)) game.hud.guide('딴 데를 봐요', '빛이 화면에 보이면 눈이 부셔요'); else game.hud.guide('그대로!', '빛이 지나갈 때까지') }
    else if (doing === 'charge:warn' && fight.foe.data.read && this.teach) { if (fight.offLane(me) > RULES.lane) game.hud.guide('그대로 있어요', '여기로는 안 와요'); else game.hud.guide('길에서 나와요', '반대쪽으로 한 걸음') }
    else if (doing === 'hush:listen' && fight.target(me) === me) game.hud.guide('가만히…', '그림자가 보여도 쏘지 마요')
    else if (!fight.result && fight.fires.some((r) => r.under && !r.spent)) game.hud.guide('불길에서 나와요', '옆으로 한 걸음')
    else if (!fight.result) game.hud.guide('')
    const f = fight.foe, sees = (z) => game.stage.onScreen(toRoom(f, { x: 0, y: 0, z }), 0.4)
    const at = sees(0)
    if (sees(0.45).inside || sees(-0.4).inside) at.inside = true // some of it is still in view
    // While hiding from the light or listening, nothing should call the player to turn.
    game.hud.arrow(fight.result || doing === 'flash:warn' || doing === 'hush:listen' ? null : at, danger)
  }

  showPet(dt) {
    const p = this.fight.pet, won = this.fight.result === 'won'
    const crouch = p.act === 'slam' && p.t <= 0.4, hidden = p.act === 'ambush' && p.t < 1
    const act = won ? 'happy' : crouch ? 'charge' : hidden ? 'hush' : { follow: 'idle', taunt: 'taunt', slam: 'slam', ambush: 'slam', blind: 'flash' }[p.act]
    this.petBeast.update(dt, { x: p.x, z: p.z, yaw: p.yaw, speed: p.speed || 0, act, phase: crouch || hidden || act === 'flash' ? 'warn' : '', t: p.t, length: crouch ? 0.4 : act === 'flash' ? 0.5 : 1, calm: act !== 'flash' }, this.fight.foe)
  }

  footsteps(dt) {
    const f = this.fight.foe
    if (this.fight.result) return
    this.steps += f.speed * dt
    if (this.steps > 0.24) { this.steps = 0; play(f.act === 'hush' ? 'rustle' : 'step', { x: f.x, y: 0, z: f.z }) }
  }

  tap() {
    const { fight, game, body } = this
    if (!body.steady) return
    const d = game.stage.look()
    const hit = fight.shoot({ x: body.x, y: body.y, z: body.z }, d)
    if (!hit) return
    // Starts low on the right, like something held in the hand.
    const from = new THREE.Vector3(body.x + d.x * 0.45 - d.z * 0.09, body.y + d.y * 0.45 - 0.17, body.z + d.z * 0.45 + d.x * 0.09)
    game.effects.shot(from, hit.at, hit.strong)
    play(hit.strong ? 'strong' : 'shoot')
  }

  react(e) {
    const { fight, game, body } = this
    const { hud, effects } = game
    const foe = fight.foe
    const here = { x: foe.x, y: 0.45, z: foe.z }
    switch (e.type) {
      case 'act': return this.actStarted(e, here)
      case 'lane': effects.showLane(e); play('locked', here); break
      case 'read': {
        const [what, how] = READ[e.habit](e.way), first = !game.save.seen.read
        this.teach ||= first
        effects.seen(first ? 1.9 : 1.5, this.beast.glowColour); effects.warded = e.habit === 'break'
        this.known = e.habit; hud.call('읽혔다!', first ? how : what, 'read', 1.7); play('read', here); game.save.seen.read = true
        break
      }
      case 'braced': effects.ring(here, this.beast.glowColour, 1.4); play('plate', here); hud.call('버텼다!', '늘 하던 대로는 안 통해요', 'warn', 1.4); break
      case 'fooled': effects.warded = false; effects.ring(here, 0x7fe9ff, 1.5); effects.burst(here, { count: 34, colour: 0x7fe9ff, speed: 2.2, size: 0.05, life: 0.6 }); play('perfect'); hud.call('허를 찔렀다!', '다음 세 발이 강해요', 'power', 1.5); break
      case 'rock': play('throw', here); break
      case 'rockLand': play('rockLand', e); effects.dust(e, 8, 0.14); break
      case 'rockBreak': play('rockBreak', e.at); effects.burst(e.at, { count: 22, colour: 0xa79c8e, speed: 1.5, size: 0.06 }); hud.mark(...PARTS.rock); break
      case 'shot': if (e.hit.part === 'miss') break; if (e.hit.part !== 'rock') { const [word, colour] = PARTS[e.hit.part]; if (word) hud.mark(word, colour) } break
      case 'wound':
        if (e.part === 'fire') { effects.burst(e.at, { count: 12, colour: 0xff7a2a, speed: 1.2, size: 0.05, life: 0.6, fall: -0.6 }); break }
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
      case 'stagger': play('pain', here); if (e.length >= RULES.stagger) hud.call('비틀거린다', `${fight.kind.weak}을 노려요`, 'good'); break
      case 'hurt': hud.hurt(); play('hurt'); navigator.vibrate?.(120); if (e.hearts === 1) hud.call('조심해요', '하트가 하나 남았어요', 'warn'); break
      case 'dodge':
        if (e.perfect) { play('perfect'); hud.call('아슬아슬!', '다음 세 발이 강해요', 'power') } else { play('dodge'); hud.mark('피했다', '#58e0a0') }
        break
      case 'empty': play('empty'); break
      case 'petNip': play(e.force > 1 ? 'thud' : 'body', here); effects.burst(here, { count: 8 * Math.min(5, e.force), colour: fight.heat > 0 ? 0xff7a2a : 0xffe0b0, speed: 1 + Math.min(5, e.force) * 0.2 }); break
      case 'petTear': { const p = this.beast.plates[e.plate]; this.beast.crack(foe.plates); if (p) effects.burst({ ...here, y: 0.55 }, { count: 12, colour: 0xb8ab99, speed: 1.6, size: 0.04 }); play('plate', here); break }
      case 'petGuard': play('thud', { ...fight.pet, y: 0.3 }); navigator.vibrate?.(60); effects.ring(body, 0x58e0a0, 0.9); hud.call(`${withEnd(this.petInfo.name, '이', '가')} 막았다`, '', 'good'); break
      case 'flash': play('burst', here); hud.white(watches(fight, body) && fight.target(body) === body ? 1 : 0.3); break
      case 'wave': effects.wave(e, this.beast.glowColour); effects.dust(here, 24); play('stomp', here); break
      case 'again': this.repeat = true; break
      case 'fire': effects.light(e.fire); play('burst', here); break
      case 'mended': this.beast.mend(foe.plates); this.beast.crack(foe.plates); play('crack', here); play('growl', here); effects.dust(here, 30); effects.ring(here, 0xb8ab99, 1); hud.call('갑옷이 돌아왔다', '', 'warn', 1.3); break
      case 'pounce': play('roar', here); effects.dust(here, 14); break
      case 'spark': play('ready'); hud.mark('불똥!', '#ffb04d'); break
      case 'turn': hud.call('또 돌진!', '한 번 더 비켜요', 'warn', 1.2); play('skid', here); effects.dust(here, 14); break
      case 'petTaunt': play('snarl', { ...fight.pet, y: 0.3 }); hud.call(this.petInfo.name, '시선을 끌고 있어요', 'good'); break
      case 'petGlow': play('chirp', { ...fight.pet, y: 0.4 }); break
      case 'petFlash': { const p = { ...fight.pet, y: 0.45 }; play('burst', p); hud.white(0.35); effects.burst(p, { count: 40, colour: this.petBeast.glowColour, speed: 2.6, size: 0.06, life: 0.6 }); effects.ring(here, this.petBeast.glowColour, 1.3); hud.call('눈이 멀었다!', fight.boundless ? '마력이 줄지 않아요' : '지금 마음껏 쏴요', 'good', 1.6); break }
      case 'petHide': play('fade', { ...fight.pet, y: 0.4 }); effects.dust(fight.pet, 6, 0.1); break
      case 'petBite': play('roar', here); play('thud', here); effects.dust(here, 16); effects.ring(here, this.petBeast.glowColour); if (e.first) hud.call(e.off ? '빈틈을 물었다!' : '물었다', e.off ? '세 배로 아파요' : '', 'good', 1); break
      case 'petWall': play('thud', here); play('crack', { ...fight.pet, y: 0.4 }); effects.dust(fight.pet, 24); effects.ring(fight.pet, 0xd6cdbd, 1.2); hud.call('부딪혔다!', e.healed ? '하트가 하나 돌아왔어요' : '지금 쏴요', 'good', 1.5); break
      case 'burn': play('burst', here); effects.burst(here, { count: 46, colour: 0xff7a2a, speed: 2, size: 0.07, life: 0.8, fall: -0.4 }); break
      case 'petCharge': play('charge', { ...fight.pet, y: 0.3 }); break
      case 'petSlam': play('thud', here); effects.dust(here, 22); effects.ring(here, 0xffc070); if (e.broke) hud.call('끊었다!', '공격이 멈췄어요', 'good'); break
      case 'won':
        for (const p of Object.keys(this.beast.plates)) effects.throwPieces(this.beast.breakPlate(p), foe) // the rest of the armour crumbles
        play('crack', here); play('roar', here); play('whimper', here); effects.dust(here, 26); hud.guide(''); hud.call('이겼다', '', 'good', 1.8); break
      case 'lost': play('lost'); hud.guide(''); hud.call('쓰러졌다', '', 'warn', 1.4); break
    }
  }

  actStarted({ act, phase }, here) {
    const { hud, effects, save } = this.game
    if (!this.fight.braced) effects.warded = false
    if (act === 'appear') { play('dig', here); effects.dust(here, 30); this.later(1.3, () => { play('roar', here); effects.closeHole() }); return }
    const first = !save.seen[act] && WARN[act]
    if (WARN[act] && (phase === 'warn' || (act === 'charge' && phase === 'aim'))) {
      const known = this.known
      if (known) this.known = act === 'charge' && phase === 'aim' ? known : null // the sign is being read: no second call over it
      if (known && act !== 'charge') { play('snarl', here); return }
      if (known === 'side' && phase === 'warn') hud.call('돌진!', '길이 옆에 있어요', 'warn', 1.2)
      else if (this.repeat) hud.call('한 번 더!', '아직 보지 마요', 'warn', 1.2)
      else if (phase === 'warn' || act !== 'charge') hud.call(WARN[act][0], act === 'wave' && this.fight.form === 'thorn' ? '두 번 와요, 오래 들고 있어요' : WARN[act][1], 'warn', 1.2)
      this.repeat = false
      if (first) this.warned.add(act)
      play({ rocks: 'growl', flash: 'glare', hush: 'fade' }[act] || 'snarl', here)
    } else if (act === 'charge' && phase === 'run') { play('charge', here); effects.dust(here, 18) }
    else if (act === 'charge' && phase === 'open') { play('skid', here); effects.dust(here, 14); hud.mark('지금!', '#ffb04d') }
    else if (act === 'sweep' && phase === 'open') play('whoosh', here)
    else if (act === 'hush' && phase === 'open') { hud.call('찾았다!', '지금 가슴을 쏴요', 'good'); play('growl', here) }
    else if (act === 'flash' && phase === 'open') hud.mark('지금!', '#ffb04d')
    if (phase === 'open' && this.warned.delete(act)) save.seen[act] = true
  }

  dispose() {
    this.game.effects.closeHole() // left before the monster was all the way out
    this.game.effects.warded = false; this.game.effects.eyeLeft = 0
    this.beast?.dispose()
    this.petBeast?.dispose()
    this.game.hud.fight(false)
    dullness(0)
  }
}
