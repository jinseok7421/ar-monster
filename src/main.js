// The course of a visit: permission, finding the floor, a fight, winning the monster over.
import { askMotionPermission, startAR, startDesktop } from './ar-camera.js'
import { Body } from './game/body.js'
import { SPECIES } from './game/species.js'
import { load, store } from './save.js'
import { Stage } from './view/stage.js'
import { Effects } from './view/effects.js'
import { Hud } from './view/hud.js'
import { Beast, loadModel } from './view/beast.js'
import { listen, play, soundState, unlockSound, wakeSound } from './view/sound.js'
import { FightMode } from './modes/fight.js'
import { BondMode } from './modes/bond.js'

const DESKTOP = new URLSearchParams(location.search).has('desktop')

const game = {
  save: load(), body: new Body(), hud: new Hud(), models: {},
  stage: null, effects: null, mode: null, tracking: 'NONE', state: 'home',
  stats: { frames: 0, time: 0, slow: 0 },

  get pet() { return this.save.pets[this.save.active] || null },

  // `make` builds the next part only after the last one has cleared its things off the screen.
  setMode(make) { this.mode?.dispose(); this.mode = null; this.mode = make ? make() : null },

  // ---- before the room --------------------------------------------------------
  home() {
    const { hud, save } = this
    const pet = this.pet
    hud.sheet({
      title: pet ? `${pet.name}와 함께 나가요` : '내 방 바닥에서 무언가 올라옵니다',
      big: pet ? `다음 상대는 ${save.level}단계예요.` : '폰을 들고 직접 피하면서 싸우세요. 이기면 내 편이 될 수도 있어요.',
      text: '두세 걸음 움직일 수 있게 바닥을 치워 주세요. 뛰지 말고, 발밑을 살피면서 하세요.',
      buttons: [{ text: '시작', id: 'go', do: (b) => this.begin(b) }],
      extra: save.last && { text: '지난번 기록 보기', quiet: true, do: () => this.info() },
      small: '카메라 영상은 폰 밖으로 나가지 않아요. 소리를 켜면 뒤에서 오는 것도 알 수 있어요.',
    })
  },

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

  async begin(button) {
    button.disabled = true
    button.textContent = '준비하는 중'
    try {
      // Both must be asked for inside the tap, before anything is awaited.
      let sound = Promise.resolve()
      try { sound = unlockSound() } catch (error) { console.warn('sound', error) }
      const motion = DESKTOP ? null : askMotionPermission()
      await motion
      sound.catch(() => {})
      const models = Object.keys(SPECIES).map(async (s) => { this.models[s] = await loadModel(s) })
      await Promise.all(models)
      await (DESKTOP ? startDesktop : startAR)(document.getElementById('view'), {
        onReady: (world) => {
          this.stage = new Stage(world)
          this.effects = new Effects(this.stage.world)
          this.hud.sheet(null)
          this.hud.show(true)
          this.find()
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
      'engine-timeout': '필요한 파일을 받지 못했어요. 인터넷 연결을 살펴봐 주세요.',
    }
    this.state = 'failed'
    this.hud.show(false)
    this.hud.sheet({ solid: true, title: '시작하지 못했어요', big: known[message] || message, buttons: [{ text: '다시 시도', do: () => location.reload() }] })
  },

  // ---- finding a place on the floor ---------------------------------------------
  nextVariant() { return this.save.level > 1 ? 1 : 0 },

  // Builds and draws the monster out of sight while the player looks for a place. Doing it at the
  // moment it appears would freeze the picture, and a freeze can cost the phone its place.
  prepare() {
    const { stage, save, pet } = this
    const beast = new Beast('bau', this.models.bau, { variant: this.nextVariant() })
    const petBeast = pet && new Beast(pet.species, this.models[pet.species], { variant: pet.variant, scale: 0.62 })
    for (const b of [beast, petBeast]) if (b) { b.root.position.set(0, -40, 0); stage.world.add(b.root) }
    beast.wearPlates({ head: 1, left: 1, right: 1 })
    stage.renderer.compile(stage.scene, stage.camera)
    this.ready = { beast, petBeast }
  },

  find() {
    this.setMode(null)
    if (!this.ready) this.prepare()
    this.state = 'find'
    this.hud.sheet(null)
    this.hud.buttons([])
    this.hud.crosshair('place')
    this.goodFor = 0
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
    else if (!ok) hud.guide('조금 더 멀리 비춰 주세요', '몬스터가 나올 자리예요')
    else { hud.guide('여기로 부르려면 화면을 누르세요', '주변에 부딪힐 것이 없는지 보세요'); if ((this.beatWait = (this.beatWait || 0) - dt) < 0) { this.beatWait = 0.7; effects.ring(p, 0xffa63d, 0.6, 0.7) } }
  },

  summon() {
    if (!this.spot) return
    const { save } = this
    this.hud.guide('')
    this.state = 'fight'
    save.fights++
    store(save)
    const { ready } = this
    this.ready = null
    this.setMode(() => new FightMode(this, { anchor: this.spot, level: save.level, pet: this.pet, variant: this.nextVariant(), ready }))
  },

  // ---- after a fight --------------------------------------------------------------
  fightOver(mode) {
    this.note()
    const { fight } = mode
    const { save, hud } = this
    this.last = { stats: { ...fight.stats }, time: fight.time, level: fight.level, variant: fight.level > 1 ? 1 : 0, species: fight.species }
    if (fight.result === 'lost') {
      store(save)
      this.state = 'sheet'
      hud.fight(false)
      const s = fight.stats
      const tip = s.core < 5 ? '돌진을 피한 뒤 뒤쪽의 빛나는 약점을 쏘면 훨씬 빨리 끝나요.' : s.dodged < 3 ? '바닥에 붉은 길이 보이면 그 길에서 한 걸음만 벗어나세요.' : '아슬아슬하게 피하면 다음 세 발이 두 배로 강해져요.'
      hud.sheet({ title: '이번에는 졌어요', big: tip, facts: [['남은 상대 체력', `${Math.ceil((fight.foe.hp / fight.foe.hpMax) * 100)}%`], ['피한 공격', `${s.dodged}번`]],
        buttons: [{ text: '다시 싸우기', id: 'again', do: () => this.find() }] })
      return
    }
    save.wins++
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
      hud.sheet({ title: '놓쳤어요', big: '다음에 이기면 따라올 확률이 20% 더 높아요.', facts, buttons: [{ text: '다시 만나러 가기', id: 'again', do: () => this.find() }] })
      return
    }
    save.failed = 0
    save.level = Math.max(save.level, last.level + 1)
    const pet = { species: last.species, variant: last.variant, name: SPECIES[last.species].variants[last.variant].name, nip: 2, slam: 8, met: Date.now() }
    save.pets.push(pet) // whoever came along so far stays at the player's side
    store(save)
    let field
    hud.sheet({ title: '이제 내 편이에요', input: { label: '이름', value: pet.name, ref: (i) => { field = i } }, facts,
      buttons: [{ text: '이 이름으로', id: 'named', do: () => { pet.name = field.value.trim() || pet.name; store(save); this.after() } }] })
  },

  after() {
    const pet = this.pet
    this.hud.sheet({ title: `${pet.name}와 싸우러 가요`, big: '이제 함께 싸워요. 시선을 끌게 하면 뒤로 돌아갈 틈이 생기고, 들이받게 하면 상대의 공격이 끊겨요.',
      buttons: [{ text: '다음 상대 부르기', id: 'again', do: () => this.find() }] })
  },

  // ---- every frame ------------------------------------------------------------------
  frame(dt) {
    if (!this.stage || this.state === 'failed') return
    dt = Math.min(dt, 0.1)
    const { body, stage, hud } = this
    if (dt > 0) { this.stats.frames++; this.stats.time += dt; if (dt > 1 / 24) this.stats.slow++ }
    body.update(dt, stage.camera.position, this.tracking === 'NORMAL')
    stage.follow(body)
    listen(body, stage.look())
    hud.update(dt)
    hud.lost(body.away && (this.state === 'fight' || this.state === 'bond'))
    if (this.state === 'find') this.updateFind(dt)
    else if (this.mode) this.mode.update(dt)
    else this.effects.update(dt, null, body)
  },

  tap() {
    wakeSound()
    if (this.state === 'find') this.summon()
    else if (this.state === 'fight') this.mode?.tap()
  },
}

window.__game = game
document.getElementById('view').addEventListener('pointerdown', (e) => { if (e.button === 0) game.tap() })
document.getElementById('taunt').addEventListener('pointerdown', () => { if (!game.mode?.fight?.petTaunt()) play('empty') })
document.getElementById('slam').addEventListener('pointerdown', () => { if (!game.mode?.fight?.petSlam()) play('empty') })
document.addEventListener('visibilitychange', () => { if (!document.hidden) wakeSound() })
game.home()
