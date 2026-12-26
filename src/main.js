// The course of a visit: permission, finding the floor, a fight, winning the monster over.
import { askMotionPermission, hasWebXR, startAR, startDesktop, startXR } from './ar-camera.js'
import { Body } from './game/body.js'
import { nature, ROUTE, SPECIES } from './game/species.js'
import { load, store } from './save.js'
import { Stage } from './view/stage.js'
import { Effects } from './view/effects.js'
import { Hud } from './view/hud.js'
import { Beast, loadModel } from './view/beast.js'
import { listen, play, soundState, unlockSound, wakeSound } from './view/sound.js'
import { FightMode } from './modes/fight.js'
import { BondMode } from './modes/bond.js'
import { CareMode } from './modes/care.js'
import { about, SKILLS, bodySize, learn, normal, offer, SLOTS, TRICKS } from './game/tricks.js'
import { advice, withEnd } from './words.js'

const DESKTOP = new URLSearchParams(location.search).has('desktop')

// Asked before the first tap: the answer must be there when the tap comes.
let webxr = false
if (!DESKTOP) hasWebXR().then((yes) => { webxr = yes })

const game = {
  save: load(), body: new Body(), hud: new Hud(), models: {},
  stage: null, effects: null, mode: null, tracking: 'NONE', state: 'home',
  stats: { frames: 0, time: 0, slow: 0 },

  get pet() { return this.save.pets[this.save.active] || null },

  // `make` builds the next part only after the last one has cleared its things off the screen.
  setMode(make) { this.mode?.dispose(); this.mode = null; this.mode = make ? make() : null },

  // ---- before the room --------------------------------------------------------
  home() {
    const { hud, save, pet } = this
    const waiting = save.pets.filter((p) => p.offered?.length)
    if (waiting.length) return this.lessons(waiting) // left before choosing
    hud.sheet(pet ? {
      title: `${withEnd(pet.name, '이', '가')} 기다려요`,
      big: this.nextFoe(),
      facts: this.about(pet),
      buttons: [
        { text: '싸우러 가기', id: 'go', do: (b) => this.begin(b, 'fight') },
        { text: `${withEnd(pet.name, '과', '와')} 쉬기`, id: 'rest', plain: true, do: (b) => this.begin(b, 'care') },
        ...(save.pets.length > 1 ? [{ text: '함께 갈 펫 바꾸기', id: 'swap', quiet: true, do: () => this.choose(() => this.home()) }] : []),
      ],
      extra: save.last && { text: '지난번 기록 보기', quiet: true, do: () => this.info() },
      small: '일어서서 시작해야 크기가 맞아요. 바닥을 치우고, 뛰지 말고, 발밑을 살피면서 하세요. 카메라 영상은 폰 밖으로 나가지 않아요.',
    } : {
      title: '내 방 바닥에서 무언가 올라옵니다',
      big: '폰을 들고 직접 피하면서 싸우세요. 이기면 내 편이 될 수도 있어요.',
      text: '일어서서 시작하세요. 두세 걸음 움직일 수 있게 바닥을 치워 주세요. 뛰지 말고, 발밑을 살피면서 하세요.',
      buttons: [{ text: '시작', id: 'go', do: (b) => this.begin(b, 'fight') }],
      extra: save.last && { text: '지난번 기록 보기', quiet: true, do: () => this.info() },
      small: '카메라 영상은 폰 밖으로 나가지 않아요. 소리를 켜면 뒤에서 오는 것도 알 수 있어요.',
    })
  },

  about(pet) {
    return [['이긴 싸움', `${pet.wins}번`], ['기분', pet.mood >= 3 ? '최고' : `${pet.mood} / 3`],
      ['기술', SPECIES[pet.species].skills.map((s) => s[1]).join(', ')],
      ['배운 것', pet.tricks.map((t) => TRICKS[t].name).join(', ') || '아직 없음']]
  },

  choose(back) {
    const { save, hud } = this
    hud.sheet({ solid: true, title: '누구와 갈까요?', cards: save.pets.map((p, i) => ({
      id: `pet${i}`, title: p.name + (i === save.active ? ' · 지금 함께' : ''),
      text: `${SPECIES[p.species].role} · 이긴 싸움 ${p.wins}번\n${SPECIES[p.species].skills.map((s) => s[1]).join(', ')}${p.tricks.length ? `\n${p.tricks.map((t) => TRICKS[t].name).join(', ')}` : ''}`,
      do: () => { save.active = i; this.keep(); back() },
    })), buttons: [{ text: '그대로 가기', plain: true, do: back }] })
  },

  keep() { store(this.save) },

  info() {
    const l = this.save.last
    this.hud.sheet({ solid: true, title: '지난번 기록', facts: [
      ['화면 속도', `초당 ${l.fps}장`], ['끊긴 화면', `${l.slow}%`], ['위치를 놓친 횟수', `${l.lost}번`], ['위치가 튄 횟수', `${l.jumps}번`],
      ['바닥 찾는 데 걸린 시간', `${l.found}초`], ['논 시간', `${Math.round(l.seconds / 60)}분`], ['소리', l.sound === 'running' ? '켜짐' : '꺼짐']],
      buttons: [{ text: '돌아가기', plain: true, do: () => this.home() }] })
  },

  note() {
    const { stats, body, save } = this
    save.last = { fps: Math.round(stats.frames / Math.max(stats.time, 0.01)), slow: Math.round((stats.slow / Math.max(stats.frames, 1)) * 100),
      lost: body.lost, jumps: body.jumps, found: Math.round(stats.found || 0), seconds: Math.round(stats.time), sound: soundState() }
    store(save)
  },

  async begin(button, purpose) {
    button.disabled = true
    button.textContent = '준비하는 중'
    try {
      // Both must be asked for inside the tap, before anything is awaited.
      let sound = Promise.resolve()
      try { sound = unlockSound() } catch (error) { console.warn('sound', error) }
      const motion = DESKTOP || webxr ? null : askMotionPermission()
      await motion
      sound.catch(() => {})
      await (DESKTOP ? startDesktop : webxr ? startXR : startAR)(document.getElementById('view'), {
        onReady: (world) => {
          this.stage = new Stage(world)
          this.effects = new Effects(this.stage.world)
          this.loading.then(() => {
            this.hud.sheet(null)
            this.hud.show(true)
            this.find(purpose)
          })
        },
        onFrame: (dt) => this.frame(dt),
        onTracking: (status) => { this.tracking = status },
        onError: (error) => this.fail(error),
      })
    } catch (error) { this.fail(error) }
  },

  fail(error) {
    console.error(error)
    const message = String(error?.message || error)
    const known = {
      'motion-denied': '움직임 센서를 허용해야 몬스터가 방 안에 서 있을 수 있어요. 다시 시도를 누르고 허용해 주세요.',
      'camera-failed': '카메라를 켜지 못했어요. 사파리에서 열었는지, 카메라를 허용했는지 살펴봐 주세요.',
      'session-ended': 'AR 화면이 닫혔어요.',
      'camera-stopped': '다른 곳에 다녀온 사이에 카메라가 멈췄어요. 펫과 단계는 그대로 남아 있어요.',
      'engine-timeout': '필요한 파일을 받지 못했어요. 인터넷 연결을 살펴봐 주세요.',
    }
    this.state = 'failed'
    this.hud.show(false)
    this.hud.sheet({ solid: true, title: this.stage ? '멈췄어요' : '시작하지 못했어요', big: known[message] || message, buttons: [{ text: '다시 시도', do: () => location.reload() }] })
  },

  // ---- finding a place on the floor ---------------------------------------------
  // Known ones come in order, after that anyone may. One that got away comes back.
  nextOne() {
    const { save } = this, step = save.level - 1
    if (step >= ROUTE.length && !(save.next < ROUTE.length)) { save.next = Math.floor(Math.random() * ROUTE.length); store(save) }
    const [species, variant] = ROUTE[step] || ROUTE[save.next]
    return { species, variant }
  },
  nextFoe() { const v = nature(this.nextOne()); return `다음 상대는 ${v.name}, ${this.save.level}단계예요. ${this.save.tries ? '지난 싸움으로 지쳐 있어요. ' : ''}${v.hint}` },
  // A kind never beaten before gives more time, one that won last time comes back tired.
  mercy() { return { fresh: !this.save.met[this.nextOne().species], tries: this.save.tries } },

  // Builds and draws the monster out of sight while the player looks for a place. Doing it at the
  // moment it appears would freeze the picture, and a freeze can cost the phone its place.
  prepare(purpose) {
    const { stage, pet } = this
    const { species, variant } = this.nextOne()
    const beast = purpose === 'fight' ? new Beast(species, this.models[species], { variant }) : null
    const petBeast = pet && new Beast(pet.species, this.models[pet.species], { variant: pet.variant, scale: bodySize(pet) })
    for (const b of [beast, petBeast]) if (b) { b.root.position.set(0, -40, 0); stage.world.add(b.root) }
    beast?.wearPlates({ head: 1, left: 1, right: 1 })
    stage.renderer.compile(stage.scene, stage.camera)
    this.ready = { purpose, pet, beast, petBeast }
  },

  // purpose: 'fight' calls the next monster, 'care' calls the pet.
  find(purpose = 'fight') {
    this.setMode(null)
    this.purpose = purpose
    if (this.ready && (this.ready.purpose !== purpose || this.ready.pet !== this.pet)) {
      this.ready.beast?.dispose(); this.ready.petBeast?.dispose()
      this.ready = null
    }
    if (!this.ready) this.prepare(purpose)
    this.state = 'find'
    this.hud.sheet(null)
    this.hud.buttons([])
    this.hud.crosshair('place')
  },

  updateFind(dt) {
    const { hud, body, stage, effects } = this
    effects.update(dt, null, body)
    if (!body.steady) { this.spot = null; hud.guide('바닥을 비추고 천천히 움직여 주세요', '무늬가 있는 바닥이 좋아요'); return }
    this.stats.found ??= this.stats.time
    const p = stage.floorAhead(body)
    const ok = p && p.distance > 1.4 && p.distance < 3.2
    this.spot = ok ? p : null
    if (!p || p.distance >= 3.2) hud.guide('바닥을 비춰 주세요', '두 걸음쯤 앞이 좋아요')
    else if (!ok) hud.guide('조금 더 멀리 비춰 주세요', this.purpose === 'care' ? '펫이 나올 자리예요' : '몬스터가 나올 자리예요')
    else { hud.guide('여기로 부르려면 화면을 누르세요', '주변에 부딪힐 것이 없는지 보세요'); if ((this.beatWait = (this.beatWait || 0) - dt) < 0) { this.beatWait = 0.7; effects.ring(p, 0xffa63d, 0.6, 0.7) } }
  },

  summon() {
    if (!this.spot) return
    const { save, ready, pet } = this
    this.ready = null
    this.hud.guide('')
    if (this.purpose === 'care') {
      this.state = 'care'
      const at = { ...this.spot, yaw: Math.atan2(this.body.x - this.spot.x, this.body.z - this.spot.z) }
      this.setMode(() => new CareMode(this, { beast: ready.petBeast, pet, at }))
      return
    }
    this.state = 'fight'
    save.fights++
    store(save)
    this.setMode(() => new FightMode(this, { anchor: this.spot, level: save.level, pet, ...this.nextOne(), ready, ...this.mercy() }))
    if (pet) { pet.mood = 0; store(save) } // the good mood goes into this fight
  },

  // ---- after a fight --------------------------------------------------------------
  fightOver(mode) {
    this.note()
    const { fight } = mode
    const { save, hud } = this
    this.last = { stats: { ...fight.stats }, time: fight.time, level: fight.level, variant: mode.variant, species: fight.species }
    if (fight.result === 'lost') {
      save.tries++
      store(save)
      this.state = 'sheet'
      hud.fight(false)
      const s = fight.stats
      const tip = advice(fight)
      hud.sheet({ title: '이번에는 졌어요', big: tip, facts: [['남은 상대 체력', `${Math.ceil((fight.foe.hp / fight.foe.hpMax) * 100)}%`], ['피한 공격', `${s.dodged}번`]],
        buttons: [{ text: '다시 싸우기', id: 'again', do: () => this.find() }] })
      return
    }
    save.wins++
    save.tries = 0
    save.met[fight.species] = true
    this.fighter = this.pet // whoever fought may learn something afterwards
    if (this.fighter) this.teach(this.fighter, 1)
    store(save)
    this.state = 'bond'
    const { beast, petBeast } = mode, chance = fight.bondChance(save.failed)
    mode.beast = mode.petBeast = null // the same bodies go on into the next part
    this.setMode(() => new BondMode(this, { beast, foe: fight.foe, chance, petBeast, pet: fight.pet }))
  },

  bondOver(end) {
    const { save, hud, last } = this
    this.state = 'sheet'
    const s = last.stats
    const facts = [['걸린 시간', `${Math.round(last.time)}초`], ['약점 맞힘', `${s.core}번`], ['아슬아슬하게 피함', `${s.perfect}번`], ['맞은 횟수', `${s.hurt}번`]]
    if (end === 'fled') {
      save.failed++
      store(save)
      hud.sheet({ title: '놓쳤어요', big: '다음에 이기면 따라올 확률이 20% 더 높아요.', facts, buttons: [{ text: this.fighter ? '다음' : '다시 만나러 가기', id: 'again', do: () => this.lessons([this.fighter]) }] })
      return
    }
    save.failed = 0
    save.level = Math.max(save.level, last.level + 1)
    delete save.next
    const pet = { species: last.species, variant: last.variant, name: nature(last).name, met: Date.now(), tricks: [nature(last).native], wins: 0, mood: 0 }
    this.teach(pet, 0)
    save.pets.push(pet) // whoever came along so far stays at the player's side
    store(save)
    let field
    hud.sheet({ title: '이제 내 편이에요', input: { label: '이름', value: pet.name, ref: (i) => { field = i } }, facts,
      buttons: [{ text: '이 이름으로', id: 'named', do: () => { pet.name = field.value.trim() || pet.name; store(save); this.lessons([this.fighter, pet]) } }] })
  },

  // The choice is dealt at once and kept, so leaving the page neither loses it nor deals a new one.
  teach(pet, wins) { pet.wins += wins; pet.offered = offer(pet) },

  // One lesson each, then on to what comes next.
  lessons(pets) {
    const [pet, ...others] = pets.filter(Boolean)
    if (!pet) return !this.stage ? this.home() : this.pet ? this.after() : this.find()
    const next = () => { delete pet.offered; this.keep(); this.lessons(others) }
    if (!pet.offered?.length) return next()
    this.hud.sheet({ solid: !this.stage, title: `${withEnd(pet.name, '이', '가')} 하나를 배워요`, big: '배운 것끼리 이어지면 싸우는 법이 달라져요.',
      cards: pet.offered.map((t, i) => ({ id: `trick${i}`, title: TRICKS[t].name, text: about(t, pet.species), do: () => {
        if (pet.tricks.length < SLOTS) { learn(pet, t); play('chirp'); return next() }
        this.forget(pet, t, next)
      } })) })
  },

  forget(pet, trick, next) {
    this.hud.sheet({ solid: !this.stage, title: '무엇을 잊을까요?', big: `새로 배울 것: ${TRICKS[trick].name}. ${about(trick, pet.species)}`,
      cards: pet.tricks.map((t, i) => ({ id: `forget${i}`, title: TRICKS[t].name, text: about(t, pet.species), do: () => { learn(pet, trick, t); play('chirp'); next() } })),
      buttons: [{ text: '배우지 않고 그대로 두기', plain: true, do: next }] })
  },

  after() {
    const { pet, save } = this
    this.state = 'sheet'
    const known = `partner-${pet.species}`, first = !save.seen[known]
    save.seen[known] = true
    this.keep()
    this.hud.sheet({ title: `${withEnd(pet.name, '과', '와')} 함께`,
      big: first ? SPECIES[pet.species].skills.map(([id, name]) => `${name}: ${SKILLS[id]}`).join(' ') : this.nextFoe(),
      facts: this.about(pet),
      buttons: [{ text: '다음 상대 부르기', id: 'again', do: () => this.find('fight') },
        { text: `${withEnd(pet.name, '과', '와')} 쉬기`, id: 'rest', plain: true, do: () => this.find('care') },
        ...(save.pets.length > 1 ? [{ text: '함께 갈 펫 바꾸기', id: 'swap', quiet: true, do: () => this.choose(() => this.after()) }] : [])] })
  },

  careOver() { this.setMode(null); this.after() },

  // ---- every frame ------------------------------------------------------------------
  frame(dt) {
    if (!this.stage || this.state === 'failed') return
    dt = Math.min(dt, 0.1)
    const { body, stage, hud } = this
    if (dt > 0) { this.stats.frames++; this.stats.time += dt; if (dt > 1 / 24) this.stats.slow++ }
    body.update(dt, stage.phone(), this.tracking === 'NORMAL')
    stage.follow(body)
    const d = stage.look()
    Object.assign(body.look, { x: d.x, y: d.y, z: d.z })
    listen(body, d)
    hud.update(dt)
    hud.lost((body.away || body.resting) && ['fight', 'bond', 'care'].includes(this.state), body.resting && !body.away)
    if (this.state === 'find') this.updateFind(dt)
    else if (this.mode) this.mode.update(dt)
    else this.effects.update(dt, null, body)
  },

  tap(e) {
    wakeSound()
    if (this.body.resting) { this.body.wake(); if (this.state !== 'find') return }
    if (this.state === 'find') this.summon()
    else if (this.state === 'fight' || this.state === 'care') this.mode?.tap(e)
  },
}

window.__game = game
game.save.pets.forEach(normal)
// Fetched while the first page is read, so that the tap leads straight into the room.
game.loading = Promise.all(Object.keys(SPECIES).map(async (s) => { game.models[s] = await loadModel(s) }))
document.getElementById('view').addEventListener('pointerdown', (e) => { if (e.button === 0) game.tap(e) })
document.getElementById('taunt').addEventListener('pointerdown', () => { if (!game.mode?.fight?.petTaunt()) play('empty') })
document.getElementById('slam').addEventListener('pointerdown', () => { if (!game.mode?.fight?.petSlam()) play('empty') })
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !game.stage || game.state === 'failed') { if (!document.hidden) wakeSound(); return }
  wakeSound()
  if (['fight', 'bond', 'care'].includes(game.state)) game.body.rest()
  // A phone may take the camera away for good while the page is out of sight.
  const { frames } = game.stats
  clearTimeout(game.waking)
  game.waking = setTimeout(() => { if (!document.hidden && game.stats.frames === frames) game.fail(new Error('camera-stopped')) }, 6000)
})
game.home()
