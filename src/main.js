// The course of a visit: permission, finding the floor, a fight, winning the monster over.
import { askMotionPermission, hasWebXR, setFineness, startAR, startDesktop, startNative, startXR } from './ar-camera.js'
import { Body } from './game/body.js'
import { bodyKey, calledIn, canEvolve, EVOLVED, kindAt, kindOf, natureOf } from './game/evolved.js'
import { COMERS, gradeOf, isKeeper, GRADES, nature, ROUTE, SPECIES, STARTERS, WILD } from './game/species.js'
import { collection, drawNext, drawOther, metAs } from './game/collection.js'
import { biteAt, claimable, DEEP, enter, enterDay, GIFTS, levelAt, open, pass, passed, powerAt, rushAt, shadowOf, take, today, vowed, VOWS, vowsOf } from './game/deep.js'
import { heard, RUMOUR, rumour, spread, told as gossip } from './game/rumour.js'
import { boon, boonIn, acknowledge, heaven, kingLevel, KINGS, kingsOf, lent, openKing, passedKing, waiting } from './game/kings.js'
import { RULES } from './game/fight.js'
import { colour, COLOURS, colours, count, news, reached, told, trail } from './game/trail.js'
import { atRisk, kept, load, outdated, pack, SETTINGS, settings, store, trouble, unpack } from './save.js'
import { Stage } from './view/stage.js'
import { Effects } from './view/effects.js'
import { Hud } from './view/hud.js'
import { Beast, dropModel, loadModel, loadSurfaces } from './view/beast.js'
import { listen, play, score, setThroat, setVolume, soundState, unlockSound, wakeSound } from './view/sound.js'
import { FightMode } from './modes/fight.js'
import { BondMode } from './modes/bond.js'
import { CareMode } from './modes/care.js'
import { helpOf, WAYS } from './game/approach.js'
import { temperOf } from './game/temper.js'
import { HuntMode } from './modes/hunt.js'
import { about, bodySize, come, evolves, formOf, learn, lessonsFor, normal, ripe, roarOf, SKILLS, winsToEvolve, winsToGrow, offer, SLOTS, TRICKS } from './game/tricks.js'
import { advice, nth, withEnd } from './words.js'
import { compose } from './view/photo.js'
import { RoomLight } from './view/light.js'
import { brings, filled, GIFTS as BROUGHT, PLACES, putBack, SHOWN, shown, takeOut, wear, worn } from './game/box.js'
import { temper } from './game/temper.js'
import { knownTreat, moodAfter, nearer, STUNTS, stunts, TIES, tieOf, TREATS, untold } from './game/close.js'
import { answers, fulfil, wishOf } from './game/wish.js'
import { paint, putAway } from './view/portrait.js'
import { forPages } from './view/runes.js'
import { APP, canShare, copy, share, tell } from './app.js'
import { alone as fromHome, browserName, outOfKakao, place } from './where.js'
import { called, carvable, CUT, cutOf, CUTS, due, GIVEN, held, owned, skilled, SPELLS, suits, uncarved, wonWith } from './game/spells.js'

// Drawn beforehand: nobody loads fifty bodies for a book. One that grew, of a kind with several colourings, is painted as it is.
const kingFace = (id) => new URL(`../assets/faces/${id}.webp`, import.meta.url).href
// (of what these evolve into, each colouring has its picture: see art/scripts/faces.py)
const faceOf = (one) => kindOf(one).face || (one.evolved && SPECIES[one.species].variants?.[one.variant || 0]?.face && new URL(`../assets/faces/${one.species}-evolved${one.variant ? `-${one.variant}` : ''}.webp`, import.meta.url).href) || (!one.evolved && !one.form && SPECIES[one.species].variants?.[one.variant || 0]?.face)
const grownFace = (one) => one.form && !one.evolved && !SPECIES[one.species].king ? new URL(`../assets/grown/${one.species}${one.variant ? `-${one.variant}` : ''}-${one.form}.webp`, import.meta.url).href : null // painted beforehand by grown.py
const nearFace = (one) => faceOf(one) || faceOf({ ...one, form: null }) // of one that has grown: as it was before, better than none
const medalOf = (one, text = calledIn(one)) => { const src = nearFace(one); return src ? { src, text, colour: gradeOf(one.species).colour, small: true } : undefined }


forPages(document.documentElement.style)
const DESKTOP = new URLSearchParams(location.search).has('desktop')
const REVIEW = 'https://github.com/jinseok7421/ar-monster/issues/new?template=review.yml'
const alone = () => !APP && fromHome()
const WHERE = DESKTOP ? 'desktop' : APP ? 'app' : place(navigator.userAgent, navigator.maxTouchPoints > 1)

// Asked before the first tap: the answer must be there when the tap comes.
let webxr = false
if (!DESKTOP && !APP) hasWebXR().then((yes) => { webxr = yes })

const game = {
  save: load(), body: new Body(), hud: new Hud(), models: {}, roomLight: new RoomLight(), wanted: [],
  stage: null, effects: null, mode: null, tracking: 'NONE', state: 'home',
  stats: { frames: 0, time: 0, slow: 0 },

  get pet() { return this.save.pets[this.save.active] || null },
  // The pet that goes into the fight: none for whoever has vowed to go alone.
  get companion() { return this.purpose === 'deep' && vowed(this.save.run, 'alone') ? null : this.pet },
  get bolts() { return colour(this.save) },

  // `make` builds the next part only after the last one has cleared its things off the screen.
  setMode(make) { this.mode?.dispose(); this.mode = null; this.mode = make ? make() : null },

  arriving: {}, // bodies on their way, by species
  // There are fifty kinds: a body is fetched only when somebody is about to see it.
  fetchBody(species) {
    if (this.models[species]) return Promise.resolve()
    return this.arriving[species] ||= loadModel(species).then((m) => { this.models[species] = m; this.arriving[species] = null }) // null: asked for again next time
  },
  // Who is at the side, who comes next, and who waits at the gate.
  fetchSoon() {
    const { save } = this
    return Promise.all([this.pet, this.nextOne(), this.pet && this.otherOne(), save.run && !save.run.foe.shadow && save.run.foe, this.pet && evolves(this.pet) && { ...this.pet, evolved: 1 }].filter(Boolean).map((o) => this.fetchBody(bodyKey(o))))
  },
  // A phone has little memory: only the bodies in use and those fetched last stay.
  shed(...using) {
    const held = Object.keys(this.models).filter((s) => this.models[s] && !using.includes(s))
    for (const s of held.slice(0, Math.max(0, held.length - 3))) { delete this.models[s]; dropModel(s) }
  },

  // On a weak signal a body may not be here yet when it is wanted.
  lacking() { return [this.purpose !== 'care' && this.nextOne(), this.pet, this.evolving && evolves(this.pet) && { ...this.pet, evolved: 1 }].filter(Boolean).map(bodyKey).filter((s) => !this.models[s]) },
  async bring(next) {
    if (!this.lacking().length) return next() // it came after all, while the page still said it had not
    const { hud } = this, turn = this.bringing = {}, called = () => withEnd(kindAt(this.lacking()[0]).name, '을', '를')
    const back = { text: '돌아가기', id: 'back', plain: true, do: () => { this.bringing = null; this.evolving = false; this.purpose = 'fight'; if (this.stage) this.after(); else this.home() } }
    const ways = this.stage && !this.pet ? [] : [back] // in the room without a pet there is nowhere to go back to
    this.state = 'sheet'
    if (this.stage) hud.fight(false)
    hud.sheet({ solid: !this.stage, title: this.purpose === 'hunt' ? '기척을 살피는 중이에요' : `${called()} 부르는 중이에요`, big: '인터넷에서 모습을 받아 오고 있어요. 잠시만 기다려 주세요.', buttons: ways })
    await Promise.race([Promise.all(this.lacking().map((s) => this.fetchBody(s))), new Promise((ok) => setTimeout(ok, 30000))])
    if (this.bringing !== turn) return
    this.bringing = null
    if (!this.lacking().length) return next()
    const others = this.pet && this.lacking().includes(bodyKey(this.pet)) && !(this.purpose !== 'care' && this.lacking()[0] === bodyKey(this.nextOne())) && this.save.pets.some((p) => this.models[bodyKey(p)])
    hud.sheet({ solid: !this.stage, title: this.purpose === 'hunt' ? '기척을 찾지 못했어요' : `${called()} 부르지 못했어요`, big: `인터넷 연결이 약한 것 같아요.${this.purpose === 'deep' ? ' 하트와 축복은 그대로 있어요.' : ''}`, buttons: [{ text: this.purpose === 'hunt' ? '다시 살피기' : '다시 부르기', id: 'retry', do: () => this.bring(next) },
      ...(others ? [{ text: '다른 펫과 가기', id: 'swap', quiet: true, do: () => this.choose(() => next()) }] : []), ...ways] })
  },

  // ---- before the room --------------------------------------------------------
  home() {
    const { hud, save, pet } = this
    if (this.purpose === 'king' || this.purpose === 'hunt') this.purpose = 'fight' // turned back before the gate
    this.fetchSoon()
    if ((WHERE === 'kakao' || WHERE === 'inside') && !this.staying) return this.outside()
    if (pet && (this.asks(pet) || ripe(pet))) return this.lessons([pet]) // left before choosing
    hud.sheet(pet ? {
      picture: this.portrait({ view: 'wide', pet, foe: this.nextOne() }, pet.name),
      home: true, title: `${withEnd(pet.name, '이', '가')} 기다려요`,
      big: this.clue(), grow: this.growing(pet), wish: this.wish(pet),
      text: this.unkept(), facts: this.gossip(),
      buttons: [
        ...this.evolveButton(),
        ...this.huntButton(),
        { text: this.restWords(pet), id: 'rest', icon: 'rest', plain: true, do: (b) => this.begin(b, 'care') },
        ...this.deepButton(), ...this.kingButton(),
        { text: '살펴보기', id: 'about', tile: 'about', do: () => this.profile() },
        { text: '불러서 연습', id: 'go', tile: 'fight', do: (b) => this.begin(b, 'fight') },
        ...(save.pets.length > 1 ? [{ text: '펫 바꾸기', id: 'swap', tile: 'swap', note: `${save.pets.length}마리`, do: () => this.choose(() => this.home()) }] : []),
        ...this.shelves(),
        ...this.runeButton(() => this.home()).map((r) => ({ ...r, quiet: false, tile: 'rune', text: '룬', note: r.text.replace('룬: ', '') })),
        this.keepTile(),
        ...this.onComputer(),
        { text: '설정', id: 'set', quiet: true, do: () => this.setting(() => this.home()) },
        { text: '저작권', id: 'legal', quiet: true, do: () => this.legal() },
      ],
      extra: save.last && { text: '지난번 기록', quiet: true, do: () => this.info() },
      small: this.keysHelp() || '일어서서 시작해야 크기가 맞아요. 바닥을 치우고, 뛰지 말고, 발밑을 살피면서 하세요. 카메라 영상은 폰 안에서만 쓰여요. 펫 사진도 직접 나눌 때만 밖으로 나가요.',
    } : {
      home: true, picture: this.portrait(STARTERS.length ? { view: 'wide', pet: { species: STARTERS[0], variant: 0 } } : { view: 'wide', foe: this.nextOne() }, ''),
      logo: '방 안의 몬스터', title: '내 방 어딘가에 숨어 있어요',
      big: `발자국을 따라가 살금살금 다가가세요. 먹이를 주거나 겨뤄서 친구가 될 수 있어요.`,
      text: `두세 걸음 움직일 바닥을 치우고 일어서서 하세요. 뛰지 말고 발밑을 살피세요.${alone() ? ' 사파리에서 키우던 펫은 거기서 보관한 글자로 데려올 수 있어요.' : ''}`,
      buttons: [{ text: '시작', id: 'go', icon: 'hunt', do: (b) => (STARTERS.length ? this.friends() : this.begin(b, 'fight')) }, { text: '보관해 둔 펫 불러오기', id: 'keep', ...(alone() ? { plain: true } : { quiet: true }), do: () => this.bringBack() }, { text: '설정', id: 'set', quiet: true, do: () => this.setting(() => this.home()) }, ...this.onComputer(), { text: '저작권', id: 'legal', quiet: true, do: () => this.legal() }],
      extra: save.last && { text: '지난번 기록 보기', quiet: true, do: () => this.info() },
      small: this.keysHelp() || '카메라 영상은 폰 안에서만 쓰여요. 펫 사진도 직접 나눌 때만 밖으로 나가요. 소리를 켜면 뒤에서 오는 것도 알 수 있어요.',
    })
  },

  // Says so when something new waits there: they have come closer, and it wants to show what it can do.
  restWords: (pet) => `${withEnd(pet.name, '과', '와')} 쉬기${brings(pet) ? ' · 선물이 있어요' : untold(pet) ? ' · 더 가까워졌어요' : ''}`,

  // How far it is to its next shape.
  growing(pet) {
    const left = !pet.form ? winsToGrow(pet) : canEvolve(pet.species) && !pet.evolved && !evolves(pet) ? winsToEvolve(pet) : 0
    return left ? { k: come(pet) / (come(pet) + left), ...(pet.form && nearFace({ ...pet, evolved: 1 }) !== nearFace(pet) && { next: nearFace({ ...pet, evolved: 1 }) }), text: `${left}번 더 이기면 ${pet.form ? '진화해요' : '자라요'}` } : undefined
  },

  // What the pet at one's side would like next; the sign that leads there bears a heart.
  wish(pet) { return { text: wishOf(pet).text, note: `♥ ${pet.name}의 소원${(pet.wish || 0) > 2 ? '' : pet.evolved ? ' · 들어주면 더 친해져요' : ' · 들어주면 더 빨리 자라요'}` } },
  // One wish to a meeting.
  grant(deed) {
    const { pet } = this
    if (!pet || this.wished || !answers(wishOf(pet), deed)) return false
    fulfil(pet); this.wished = `${pet.name}의 소원을 들어줬어요! ${pet.evolved ? '우리는 더 가까워졌어요.' : '한 번 이긴 만큼 더 자랐어요.'}`
    this.hud.glad(`♥ ${pet.name}의 소원을 들어줬어요`); play('chirp')
    this.keep()
    return true
  },

  // A new player is not sent out alone: one of three small ones comes along, if wanted.
  friends() {
    this.hud.sheet({ solid: true, title: '누구와 함께할까요?', text: '고른 친구가 옆에서 같이 싸워요. 다른 친구들도 나중에 만날 수 있어요.',
      grid: STARTERS.map((species) => ({ id: `friend-${species}`, title: nature({ species, variant: 0 }).name, marks: [], picture: this.portrait({ view: 'face', pet: { species, variant: 0 } }, ''), do: () => this.friend(species) })),
      buttons: [{ text: '돌아가기', id: 'back', plain: true, do: () => this.home() }, { text: '혼자 바로 싸워 보기', id: 'alone', quiet: true, do: (b) => this.begin(b, 'fight') }] })
  },
  friend(species) {
    const one = { species, variant: 0 }, { name, native } = nature(one), { story, skills } = SPECIES[species]
    const go = (b) => {
      if (!this.save.pets.length) { this.save.pets.push({ ...one, name, met: Date.now(), tricks: [native], wins: 0, mood: 0, born: 1 }); this.save.active = 0; this.save.met[species] = this.save.seen.friend = true; this.keep() }
      this.begin(b, 'hunt') // the first one is found as well
    }
    this.fetchBody(species)
    this.hud.sheet({ solid: true, picture: this.portrait({ view: 'wide', pet: one }, name), title: name, big: story, long: skills.slice(0, 1).map(([id, called]) => [called, SKILLS[id]]),
      buttons: [{ text: `${withEnd(name, '과', '와')} 시작하기`, id: 'with', do: go }, { text: '다른 친구 보기', id: 'back', quiet: true, do: () => this.friends() }] })
  },

  unkept: () => (trouble.now ? '지금 폰에 저장이 안 되고 있어요. 저장 공간을 비우거나, 보관에서 글자로 남겨 두세요.' : undefined),

  // Opened inside a messenger, where the camera may never start: the way out comes first.
  outside() {
    const app = WHERE === 'kakao' ? '카카오톡' : '다른 앱', to = browserName(navigator.userAgent), clean = location.href.split('#')[0]
    this.hud.sheet({ solid: true, title: `${to}에서 열어 주세요`, big: `지금은 ${app} 안에서 열려 있어요. 여기서는 카메라가 켜지지 않을 수 있어요.`,
      text: `화면의 공유 단추에서 ${withEnd(to, '을', '를')} 고르거나, 주소를 복사해 ${to}에 붙여 넣어도 돼요.`,
      buttons: [...(WHERE === 'kakao' ? [{ text: `${to === '크롬' ? '크롬으로' : '사파리로'} 열기`, id: 'out', do: () => { location.href = outOfKakao(clean) } }] : []),
        { text: '주소 복사하기', id: 'copy', plain: WHERE === 'kakao', do: async (b) => { try { await navigator.clipboard.writeText(clean); b.textContent = '복사했어요' } catch { b.textContent = clean } } },
        { text: '그냥 여기서 하기', id: 'stay', quiet: true, do: () => { this.staying = true; this.home() } }] })
  },
  // A computer cannot be carried round a monster. It gets a taste with keys and mouse.
  onComputer: () => (WHERE === 'computer' ? [{ text: '컴퓨터에서 맛보기', id: 'taste', quiet: true, do: () => { location.search = '?desktop' } }] : []),
  keysHelp: () => (DESKTOP ? '맛보기: W A S D로 걷고, 마우스 오른쪽 단추를 누른 채 끌어서 둘러보고, 왼쪽 단추로 쏴요. C는 몸 낮추기, 스페이스는 폰 높이 들기, Q와 E는 폰 기울이기예요. 진짜 싸움은 폰에서 해요.'
    : WHERE === 'computer' ? '폰에서 여는 게임이에요. 이 주소를 폰의 사파리에서 열어 주세요.' : ''),

  // Pictures are drawn after the page is there, and never while the camera starts or runs.
  portrait(job, alt) {
    const one = job.pet || job.foe, face = job.view === 'face' && faceOf(one)
    if (face) return { alt, dark: !job.pet, into: (show) => show(face) } // drawn beforehand: nobody loads fifty bodies for a book
    return { alt, soon: job.view === 'wide' && job.pet && faceOf(job.pet), into: (show, gone, alive) => {
      this.wanted.push({ ...job, show, gone, ...(job.view === 'wide' && { alive, touched: (kind) => { wakeSound(); setThroat(kind); play('chirp') } }) })
      clearTimeout(this.painting)
      this.painting = setTimeout(async () => {
        await this.loading
        const jobs = this.wanted.splice(0).filter((j) => !j.gone()), needs = (j) => [j.pet, j.foe].filter(Boolean).map(bodyKey), here = (j) => needs(j).every((s) => this.models[s])
        const late = jobs.filter((j) => !here(j)), draw = (list) => (this.stage ? null : paint(this.models, list, () => this.starting))
        await draw(jobs.filter(here))
        for (const j of late) { if (this.stage || j.gone()) continue; await Promise.all(needs(j).map((s) => this.fetchBody(s))); if (here(j)) await draw([j]) } // nobody is drawn without its body
      }, 60)
    } }
  },

  // Where one came from: the first page, or the one in the room.
  hub() { if (this.stage) this.after(); else this.home() },
  keepTile() {
    const { save } = this
    return { text: '보관', id: 'keep', tile: 'keep', ...(atRisk(save) ? { marked: true, note: save.safe ? '새 펫도 보관' : '아직 안 했어요' } : {}), do: () => this.keeping() }
  },
  // What has been gathered, from either of them.
  shelves() {
    const { save } = this, { kinds } = collection(save.pets, save.road, save.met, save.seen)
    return [{ text: '도감', id: 'book', tile: 'book', note: `${new Set(save.pets.map((p) => p.species)).size} / ${new Set(kinds.map((k) => k.species)).size}종`, do: () => this.book() },
      { text: '발자취', id: 'trail', tile: 'trail', note: `${reached(save).length} / ${trail(save).length}`, do: () => this.steps() },
      ...(filled(save) ? [{ text: '보물 상자', id: 'box', tile: 'box', note: `${filled(save)} / ${Object.keys(BROUGHT).length}`, do: () => this.chest() }] : [])]
  },
  profile() {
    const { pet } = this, kind = kindOf(pet), form = formOf(pet)
    this.hud.sheet({ solid: true, warm: !this.stage, ...(this.stage ? { medal: medalOf(pet) } : { picture: this.portrait({ view: 'wide', pet }, pet.name) }), title: pet.name,
      facts: [['종류', calledIn(pet)], ['등급', gradeOf(pet.species).name], ...(pet.wears ? [['머리에', BROUGHT[pet.wears].name]] : []), ...this.about(pet).slice(0, 7)],
      long: [[temper(pet).name, temper(pet).text], ...(pet.evolved ? [[kind.name, kind.story], roarOf(pet.species)] : []), ...(form ? [[form.name, form.text]] : []), ...kind.skills.map(([id, name]) => [name, SKILLS[id]]), ...pet.tricks.map((t) => [TRICKS[t].name, about(t, pet.species)]), ...stunts(pet).map((s) => [`재주: ${STUNTS[s].name}`, `쉴 때 ${STUNTS[s].text}`]), ['좋아하는 먹이', knownTreat(this.save, pet.species) ? `${withEnd(TREATS[knownTreat(this.save, pet.species)], '을', '를')} 가장 좋아해요.` : '아직 몰라요. 쉴 때 이것저것 줘 보세요.']],
      buttons: [{ text: '돌아가기', id: 'back', plain: true, do: () => this.hub() }, ...(filled(this.save) ? [{ text: '꾸며 주기', id: 'adorn', icon: 'box', do: () => this.adorn(pet, () => this.profile()) }] : []), ...(pet.tricks.length >= SLOTS ? [{ text: '배운 것 바꾸기', id: 'relearn', icon: 'swap', do: () => this.relearn(pet, () => this.profile()) }] : []), { text: '이름 바꾸기', id: 'rename', quiet: true, do: () => this.christen(pet, undefined, () => this.profile(), '새 이름을 지어 주세요') }] })
  },

  // One of the gifts on its head: seen at rest, in fights, on photos and on the first page.
  adorn(pet, back) {
    const { save } = this, on = worn(save), done = () => { this.keep(); play('knot'); back() }
    this.hud.sheet({ solid: true, title: `${withEnd(pet.name, '을', '를')} 꾸며 줄까요?`, text: '선물을 하나 골라 머리에 얹어 줘요. 쉴 때와 싸울 때, 사진에서도 보여요.',
      grid: Object.keys(BROUGHT).filter((id) => save.box?.[id]).map((id) => ({ id: `put-${id}`, title: BROUGHT[id].name, marks: [], tag: on[id] ? [on[id] === pet ? '지금' : on[id].name, '#ffd36b'] : save.box[id].at ? ['방에', '#8fe3c0'] : undefined, picture: { alt: '', into: (show) => show(`assets/box/${id}.webp`) }, do: () => { if (pet.wears === id) return back(); wear(save, pet, id); done() } })),
      buttons: [...(pet.wears ? [{ text: '벗겨 주기', id: 'bare', plain: true, do: () => { delete pet.wears; done() } }] : []), { text: '돌아가기', id: 'back', plain: true, do: back }] })
  },

  // Everything there is to gather. What was met but not won over is a dark shape, the rest a question.
  book(grade = 0, keep = false) {
    const { kinds, count, all } = collection(this.save.pets, this.save.road, this.save.met, this.save.seen), bodies = new Set(kinds.map((k) => k.species)), mine = new Set(this.save.pets.map((p) => p.species))
    const list = kinds.filter((k) => !grade || k.grade === grade).sort((a, b) => a.grade - b.grade), of = (g) => [...bodies].filter((s) => SPECIES[s].grade === g)
    this.hud.sheet({ solid: true, keep, title: `모은 몬스터 ${mine.size} / ${bodies.size}종`,
      text: count === all ? '모두 모았어요.' : `빛깔과 자란 모습까지는 ${count} / ${all}이에요. 펫을 키우거나 자란 몬스터와 계약하면 아래 칸이 채워져요.${kinds.some((k) => k.deep && !k.owned) ? ` 마루와 우레는 깊은 문에서 기다려요.${this.save.ends ? ' 이제는 방으로 찾아오기도 해요.' : ''}` : ''}`,
      tabs: [{ id: 'grade0', text: '전체', on: !grade, do: () => this.book(0, true) }, ...Object.entries(GRADES).map(([g, q]) => ({ id: `grade${g}`, text: `${q.name} ${of(+g).filter((s) => mine.has(s)).length}/${of(+g).length}`, colour: q.colour, on: grade === +g, do: () => this.book(+g, true) }))],
      grid: list.map((k) => ({ id: `kind${kinds.indexOf(k)}`, title: k.met ? nature(k).name : '?', tag: [GRADES[k.grade].name, GRADES[k.grade].colour], marks: [...k.forms.map((f) => [k.met ? SPECIES[k.species].forms[f.form].name.split(' ')[0] : '?', f.owned]), ...(k.last !== undefined ? [['진화', !!k.last]] : [])],
        dim: !k.owned, picture: !k.met ? { alt: '', shape: true, into: (show) => show(faceOf({ species: k.species, variant: k.variant })) } : k.met && this.portrait(k.owned ? { view: 'face', pet: { species: k.species, variant: k.variant, ...(!SPECIES[k.species].face && !this.stage && { form: k.shape }) } } : { view: 'face', foe: { species: k.species, variant: k.variant } }, ''),
        do: k.met && (() => this.page(k, grade)) })),
      buttons: [{ text: '돌아가기', id: 'back', plain: true, do: () => this.hub() }] })
  },

  // What the pets have brought, by the place it comes from. What is still missing is a dark shape.
  chest(place = '', keep = false) {
    const { box = {} } = this.save, on = worn(this.save), all = Object.keys(BROUGHT), n = (p) => all.filter((id) => BROUGHT[id].of === p), have = (list) => list.filter((id) => box[id]).length, src = (id) => `assets/box/${id}.webp`
    this.hud.sheet({ solid: true, keep, title: `보물 상자 ${have(all)} / ${all.length}`,
      text: have(all) === all.length ? '펫들이 가져다준 것을 모두 모았어요.' : '아는 사이가 된 펫은 함께 두 번 이길 때마다 선물을 하나 물고 와요. 펫과 쉴 때 받아요. 사는 곳에 따라 가져오는 것이 다르고, 귀한 것은 단짝부터 가져와요.',
      tabs: [{ id: 'place', text: '전체', on: !place, do: () => this.chest('', true) }, ...Object.entries(PLACES).map(([p, q]) => ({ id: `place-${p}`, text: q.name, colour: q.colour, on: place === p, do: () => this.chest(p, true) }))],
      grid: (place ? n(place) : all).map((id) => ({ id: `got-${id}`, title: box[id] ? BROUGHT[id].name : '?', tag: on[id] ? [on[id].name, '#ffd36b'] : box[id]?.at ? ['방에', '#8fe3c0'] : BROUGHT[id].rare ? ['귀함', '#ffd36b'] : undefined, marks: [], dim: !box[id], picture: { alt: '', shape: !box[id], into: (show) => show(src(id)) }, do: box[id] && (() => this.brought(id, place)) })),
      buttons: [{ text: '돌아가기', id: 'back', plain: true, do: () => this.hub() }] })
  },
  brought(id, place) {
    const g = BROUGHT[id], { n, by, on, at } = this.save.box[id], full = !at && shown(this.save).length >= SHOWN, again = () => { this.keep(); play('knot'); this.brought(id, place) }, day = on ? new Date(on) : null
    this.hud.sheet({ solid: true, medal: { src: `assets/box/${id}.webp`, text: PLACES[g.of].name + (g.rare ? ' · 귀함' : ''), colour: PLACES[g.of].colour }, title: g.name, text: g.text,
      facts: [...(by ? [['처음 가져온 펫', by]] : []), ...(day ? [['받은 날', `${day.getFullYear()}. ${day.getMonth() + 1}. ${day.getDate()}.`]] : []), ['받은 수', `${n}개`]],
      small: worn(this.save)[id] ? `지금은 ${worn(this.save)[id].name}의 머리에 얹혀 있어요.` : at ? '펫과 쉴 때 방에 놓여 있어요. 손가락으로 끌어서 옮겨요.' : full ? `방에는 ${SHOWN}개까지 놓을 수 있어요. 다른 것을 먼저 넣어 주세요.` : '방에 놓으면 펫과 쉴 때 보이고, 사진에도 같이 찍혀요.',
      buttons: [...(this.pet && !worn(this.save)[id] ? [{ text: `${this.pet.name}에게 얹어 주기`, id: 'puton', do: () => { wear(this.save, this.pet, id); again() } }] : []),
        ...(at || worn(this.save)[id] ? [{ text: '상자에 넣기', id: 'putaway', plain: true, do: () => { putBack(this.save, id); delete worn(this.save)[id]?.wears; again() } }] : full ? [] : [{ text: '방에 놓기', id: 'takeout', plain: true, do: () => { takeOut(this.save, id); again() } }]), { text: '돌아가기', id: 'back', plain: true, do: () => this.chest(place) }] })
  },

  // ---- what the player has done ------------------------------------------------------
  // Said once, wherever the player stands when it is noticed.
  tidings() {
    const fresh = news(this.save)
    if (!fresh.length) return undefined
    const had = colours({ ...this.save, seen: this.save.seen }).length, before = Object.values(COLOURS).filter((c) => c.from <= reached(this.save).length - fresh.length).length
    told(this.save, fresh)
    this.keep()
    return `새 발자취${fresh.length > 3 ? ` ${fresh.length}개를 남겼어요` : `: ${fresh.map((t) => t.name).join(', ')}`}.${had > before ? ' 새 마법탄 빛깔도 얻었어요. 발자취에서 고르세요.' : ''}`
  },
  steps() {
    const { save } = this, all = trail(save), mine = reached(save).length, may = colours(save), now = Object.keys(COLOURS).find((id) => COLOURS[id] === colour(save)), next = Object.values(COLOURS).find((c) => c.from > mine)
    told(save, news(save)); this.keep()
    this.hud.sheet({ solid: true, title: `발자취 ${mine} / ${all.length}`, big: `마법탄은 지금 ${COLOURS[now].name}이에요.${next ? ` 발자취 ${next.from - mine}개를 더 남기면 ${next.name}을 얻어요.` : ''}`,
      swatches: may.length > 1 && may.map((id) => ({ id: `colour-${id}`, label: COLOURS[id].name, colours: [COLOURS[id].plain, COLOURS[id].strong], on: id === now, do: () => { save.colour = id; this.keep(); play('knot'); this.steps() } })),
      goals: all.sort((a, b) => (b.now >= b.of) - (a.now >= a.of) || b.now / b.of - a.now / a.of),
      buttons: [{ text: '돌아가기', id: 'back', plain: true, do: () => this.hub() }] })
  },

  page(k, grade = 0) {
    const one = { species: k.species, variant: k.variant }, mine = this.save.pets.filter((p) => p.species === k.species && p.variant === k.variant)
    this.hud.sheet({ solid: true, warm: k.owned && !this.stage, ...(this.stage ? { medal: medalOf(k.last ? { ...one, form: k.last.form, evolved: 1 } : { ...one, form: k.owned ? k.shape : null }) } : { picture: this.portrait(k.owned ? { view: 'wide', pet: k.last ? { ...one, form: k.last.form, evolved: 1 } : { ...one, form: k.shape } } : { view: 'wide', foe: one }, '') }), title: nature(k).name, big: nature(k).hint, text: SPECIES[k.species].story,
      facts: [['등급', GRADES[k.grade].name], ['기술', SPECIES[k.species].skills.map((q) => q[1]).join(', ')], ['함께하는 펫', mine.map((p) => p.name).join(', ') || '아직 없음'], ...k.forms.map((f) => [SPECIES[k.species].forms[f.form].name, f.owned ? '모았어요' : '아직']), ...(k.last !== undefined ? [['진화', k.last ? natureOf({ ...one, evolved: 1 }).name : '아직']] : [])],
      long: k.forms.map((f) => [SPECIES[k.species].forms[f.form].name, SPECIES[k.species].forms[f.form].text]).concat(k.last ? [[EVOLVED[k.species].name, EVOLVED[k.species].story]] : []),
      buttons: [{ text: '돌아가기', id: 'back', plain: true, do: () => this.book(grade) }] })
  },

  about(pet) {
    return [['소원', wishOf(pet).text], ['들어준 소원', `${pet.wish || 0}번`], ['이긴 싸움', `${pet.wins}번`], ['기분', pet.mood >= 3 ? '최고' : `${pet.mood} / 3`], ['사이', TIES[tieOf(pet)].name], ['성격', temper(pet).name],
      ['성장', formOf(pet)?.name || `${winsToGrow(pet)}번 더 이기면`],
      ...(canEvolve(pet.species) ? [['진화', pet.evolved ? kindOf(pet).name : !pet.form ? '먼저 자라야 해요' : evolves(pet) ? '지금 할 수 있어요' : `${winsToEvolve(pet)}번 더 이기면`]] : []),
      ['기술', SPECIES[pet.species].skills.map((s) => s[1]).join(', ')],
      ['배운 것', pet.tricks.map((t) => TRICKS[t].name).join(', ') || '아직 없음']]
  },

  choose(back) {
    const calls = [this.nextOne(), this.otherOne()].filter(Boolean).map(temperOf), { save, hud } = this, order = save.pets.map((p, i) => [p, i]).sort(([, a], [, b]) => (b === save.active) - (a === save.active) || b - a) // the one at the side first, then whoever came last
    hud.sheet({ solid: true, title: '누구와 갈까요?', cards: order.map(([p, i]) => ({
      id: `pet${i}`, picture: this.stage ? (nearFace(p) ? { alt: '', into: (show) => show(nearFace(p)) } : null) : this.portrait({ view: 'face', pet: p }, ''), title: p.name + (evolves(p) ? ' · 진화할 수 있어요' : i === save.active ? ' · 지금 함께' : p.offered?.length && p.tricks.length < SLOTS ? ` · 배울 것 ${1 + (p.more || 0)}개` : ''),
      text: `${p.evolved ? `${kindOf(p).name} · ` : ''}${formOf(p)?.name || SPECIES[p.species].role}\n♥ ${wishOf(p).text}${calls.includes(wishOf(p).temper) ? ' (지금 그 기척이 있어요)' : ''}\n${p.wins}번 이김 · ${SPECIES[p.species].skills.map((s) => s[1]).join(', ')}${p.tricks.length ? `\n${p.tricks.map((t) => TRICKS[t].name).join(', ')}` : ''}`,
      do: () => { save.active = i; this.keep(); if (this.asks(p) || ripe(p)) this.lessons([p], () => { this.grew = false; back() }); else back() }, // what a new one learns is chosen when it first comes along
    })), buttons: [{ text: '그대로 가기', plain: true, do: back }] })
  },

  keep() { store(this.save) },

  // ---- what the player has set -----------------------------------------------------
  obey() {
    const set = this.set = settings(this.save, matchMedia('(prefers-reduced-motion: reduce)').matches)
    setVolume([0, 0.4, 1][set.sound])
    this.hud.soften(set.calm)
  },
  setting(back) {
    const { set } = this, next = (key) => () => { const all = SETTINGS[key]; this.save.set = { ...set, [key]: all[(all.indexOf(set[key]) + 1) % all.length] }; this.keep(); this.obey(); play('knot'); this.setting(back) }
    this.hud.sheet({ solid: !this.stage, title: '설정', text: '누를 때마다 바뀌어요.', cards: [
      { id: 'set-sound', sign: 'sound', title: `소리: ${['끔', '작게', '보통'][set.sound]}`, text: '폰이 무음이어도 소리가 나요. 소리가 있으면 뒤에서 오는 것도 알 수 있어요.', do: next('sound') },
      { id: 'set-music', sign: 'music', title: `음악: ${set.music ? '켬' : '끔'}`, text: '방에서 낮게 깔리는 소리예요. 싸우는 소리는 그대로 나요.', do: next('music') },
      { id: 'set-pace', sign: 'pace', title: `빠르기: ${set.pace === 'easy' ? '천천히' : '보통'}`, text: set.pace === 'easy' ? '몬스터가 예고를 길게 하고 더 오래 쉬어요. 다음 싸움부터 바뀌어요.' : '너무 빠르면 눌러서 천천히로 바꾸세요. 얻는 것은 같아요.', do: next('pace') },
      { id: 'set-room', sign: 'room', title: `공간: ${{ wide: '넓은 방', small: '좁은 방', spot: '거의 제자리' }[set.room]}`, text: { wide: '몬스터가 두 걸음쯤 앞에 있어요. 방이 좁으면 눌러서 바꾸세요.', small: '몬스터가 더 가까이에서, 덜 돌아다녀요. 더 좁으면 한 번 더 누르세요.', spot: '걷지 않아도 돼요. 몸을 돌리고 팔을 뻗으면 닿는 곳까지 와요. 싸울 때만 한 걸음 비켜설 자리가 필요해요.' }[set.room], do: next('room') },
      { id: 'set-calm', sign: 'calm', title: `번쩍이는 빛: ${set.calm ? '약하게' : '그대로'}`, text: '화면이 하얗게 번쩍이거나 붉어지는 것을 약하게 해요. 싸우는 규칙은 같아요.', do: next('calm') }],
      buttons: [{ text: '돌아가기', id: 'back', plain: true, do: back }, ...(this.stage || APP ? [] : [{ text: '후기 보내기', id: 'review', quiet: true, do: () => window.open(REVIEW, '_blank', 'noopener') }])] })
  },

  // ---- a break in the middle of a fight ---------------------------------------------
  pause() {
    if (this.state !== 'fight' || !this.mode?.fight || this.mode.fight.result || this.paused) return
    this.paused = true
    this.hold = 0
    this.mode.drop()
    this.body.rest()
    this.resting()
  },
  // Everything still stands for a moment, so that the player can find the monster and see what it was about to do.
  goOn() {
    if (this.hold > 0) return
    if (this.state !== 'fight' || this.mode?.fight?.result) return this.body.wake()
    this.hold = 1.6
    this.body.holding = true
    this.hud.call('준비!', '곧 이어져요', 'good', 1.6)
  },
  resting() {
    const go = () => { this.paused = false; wakeSound(); this.hud.sheet(null); this.goOn() }
    this.hud.sheet({ title: '잠깐 멈췄어요', big: '멈춘 동안에는 몬스터도 멈춰 있어요. 다시 설 자리에 서서 이어 하세요.',
      buttons: [{ text: '이어 하기', id: 'goon', do: go }, { text: '설정', id: 'set', plain: true, do: () => this.setting(() => this.resting()) },
        { text: '싸움 그만두기', id: 'quit', quiet: true, do: () => { this.paused = false; this.bleed(); const left = this.mode?.fight; if (['fight', 'hunt'].includes(this.purpose) && left?.heard && left.stats.hurt >= RUMOUR.rough) { spread(this.save, true, left.stats.hurt, left.mind.tale); this.keep() } const deep = this.purpose === 'deep' && this.save.run; this.setMode(null); if (deep) this.deep(); else if (this.pet) this.after(); else this.find() } }] })
  },

  // ---- the pets as text, for the day the browser forgets them ------------------
  // In the room the text is only given out: taking another in starts the game anew, and belongs to the first page.
  keeping(back = () => this.hub()) {
    const code = pack(this.save)
    let area
    const done = (b, text) => { b.textContent = text }, noted = () => { kept(this.save); this.keep() }
    this.hud.sheet({ solid: true, title: '펫 보관하기', big: '아래 글자에 펫과 단계가 모두 들어 있어요. 메모 앱 같은 곳에 두었다가 붙여 넣으면 그대로 돌아와요.',
      text: APP ? '펫은 폰을 백업할 때 함께 저장돼요. 게임을 지우면 펫도 사라져요. 그때 이 글자로 되찾을 수 있어요.' : alone() ? '폰을 바꾸거나 홈 화면에서 게임을 지우면 펫도 사라져요. 그때 이 글자로 되찾을 수 있어요.' : '사파리를 쓰면서 7일 동안 이 게임을 열지 않으면 사파리가 펫을 지울 수 있어요. 홈 화면에 추가한 게임은 따로 저장하니, 거기서도 이 글자로 데려오세요.',
      area: { value: code, label: '보관할 글자', ref: (t) => { area = t } },
      small: [this.stage && '되찾을 때는 게임을 새로 열고 첫 화면의 보관을 누르세요.', this.save.run && '지금 가고 있는 깊은 문은 글자에 담기지 않아요.'].filter(Boolean).join(' ') || undefined,
      buttons: [
        { text: '글자 복사하기', id: 'copy', do: async (b) => {
          try { await copy(code); noted(); done(b, '복사했어요') } catch { area.focus(); area.select(); done(b, '글자를 길게 눌러 복사하세요') }
        } },
        ...(canShare({ text: code }) ? [{ text: '메모나 메시지로 보내기', id: 'share', plain: true, do: () => share({ text: code }).then(noted, () => { /* closed without sending */ }) }] : []),
        ...(this.stage ? [] : [{ text: '보관해 둔 펫 불러오기', id: 'bring', plain: true, do: () => this.bringBack() }]),
        ...(this.save.before && !this.stage ? [{ text: '바꾸기 전 펫으로 되돌리기', id: 'before', quiet: true, do: () => this.exchange(unpack(this.save.before.text), this.save.before) }] : []),
        { text: '돌아가기', id: 'back', quiet: true, do: back }] })
  },

  bringBack(wrong = '') {
    let area
    this.hud.sheet({ solid: true, title: '펫 불러오기', big: wrong || '보관해 둔 글자를 붙여 넣으세요.',
      area: { label: '보관해 둔 글자', hint: 'ARM1.…', ref: (t) => { area = t } },
      buttons: [
        { text: '불러오기', id: 'read', do: () => {
          const found = unpack(area.value)
          if (!found?.pets.length) return this.bringBack(found ? '이 글자에는 펫이 없어요. 다른 글자를 붙여 넣어 주세요.' : '글자를 읽지 못했어요. 처음부터 끝까지 복사했는지 살펴봐 주세요.')
          this.exchange(found)
        } },
        { text: '돌아가기', id: 'back', quiet: true, do: () => this.home() }] })
  },
  // What is there now is kept beside what comes, so that it can be had back.
  exchange(found, back = null) {
    if (!found) return this.home()
    const had = this.save.pets.map((p) => p.name), few = (list) => (list.length > 6 ? `${list.slice(0, 5).join(', ')} 외 ${list.length - 5}마리` : list.join(', ') || '없음')
    const take = () => { for (const k of ['set', 'light', 'last']) if (this.save[k] !== undefined) found[k] = this.save[k]; if (had.length) found.before = { text: pack(this.save), safe: this.save.safe }; if (!back) kept(found); else if (back.safe) found.safe = back.safe; this.save = found; this.keep(); this.home() }
    if (!had.length) return take()
    this.hud.sheet({ solid: true, title: '지금 것과 바꿀까요?', big: `지금 펫과 단계가 불러온 것으로 바뀌어요. 바꾸기 전 것은 보관하기에서 한 번 되돌릴 수 있어요.${this.save.run ? ' 가던 깊은 문은 여기서 끝나고, 되돌려도 돌아오지 않아요.' : ''}`,
      facts: [['지금 펫', few(had)], ['지금 단계', `${this.save.level}단계`], ['불러올 펫', few(found.pets.map((p) => p.name))], ['불러올 단계', `${found.level}단계`]],
      buttons: [{ text: '바꾸기', id: 'replace', do: take }, { text: '그만두기', id: 'stay', plain: true, do: () => this.home() }] })
  },

  // What others made and we use, with the words their licences ask for.
  legal() {
    this.hud.sheet({ solid: true, title: '저작권',
      big: '몬스터, 룬, 소리와 규칙은 이 게임을 위해 만들었어요.',
      text: APP ? undefined : 'This product includes the XR Engine software developed by Niantic Spatial, Inc. Copyright © 2026 Niantic Spatial, Inc. All rights reserved. Licensed under the XR Engine license, provided without warranty: github.com/8thwall/engine/blob/main/LICENSE',
      small: 'three.js · Copyright © 2010-2026 three.js authors · MIT License: github.com/mrdoob/three.js/blob/dev/LICENSE',
      buttons: [{ text: '돌아가기', id: 'back', plain: true, do: () => this.home() }] })
  },

  info() {
    const l = this.save.last
    this.hud.sheet({ solid: true, title: '지난번 기록', facts: [
      ['화면 속도', `초당 ${l.fps}장`], ['끊긴 화면', `${l.slow}%`], ['위치를 놓친 횟수', `${l.lost}번`], ['위치가 튄 횟수', `${l.jumps}번`],
      ['바닥 찾는 데 걸린 시간', `${l.found}초`], ['논 시간', `${Math.round(l.seconds / 60)}분`], ['소리', l.sound === 'running' ? '켜짐' : '꺼짐'],
      ...(l.worst ? [['가장 길게 멈춘 시간', `${l.worst}초`]] : []), ...(l.held ? [['폰을 든 높이', `${l.held}m`]] : []), ...(l.reads !== undefined ? [['버릇을 읽힘 · 허를 찌름', `${l.reads}번 · ${l.fooled}번`]] : []),
      ['그림 곱기', ['가장 곱게', '한 단계 낮춤', '두 단계 낮춤'][this.save.light || 0]]],
      text: this.save.light ? '지난번에 화면이 자주 끊겨서 그림을 덜 곱게 그리고 있어요.' : undefined,
      buttons: [{ text: '돌아가기', plain: true, do: () => this.home() },
        ...(this.save.light ? [{ text: '다시 가장 곱게 그리기', id: 'fine', quiet: true, do: () => { this.save.light = 0; l.judged = true; this.keep(); this.info() } }] : [])] })
  },

  note() {
    const { stats, body, save } = this
    save.last = { fps: Math.round(stats.frames / Math.max(stats.time, 0.01)), slow: Math.round((stats.slow / Math.max(stats.frames, 1)) * 100),
      lost: body.lost, jumps: body.jumps, found: Math.round(stats.found || 0), seconds: Math.round(stats.time), sound: soundState(),
      worst: +(stats.worst || 0).toFixed(1), held: +body.usual.toFixed(2), reads: this.mode?.fight?.mind.reads ?? save.last?.reads ?? 0, fooled: this.mode?.fight?.mind.fooled ?? save.last?.fooled ?? 0 }
    store(save)
  },

  // A phone that was too slow last time gets a coarser picture this time.
  lighten() {
    const { save } = this, l = save.last
    if (l && !l.judged && l.seconds >= 20 && l.slow > 15) save.light = Math.min(2, (save.light || 0) + 1)
    if (l) { l.judged = true; store(save) }
    setFineness(save.light || 0)
  },

  async begin(button, purpose) {
    if (this.starting) return // the camera must be started only once
    if (outdated()) return location.reload() // never into a fight whose outcome could not be kept
    this.starting = true
    for (const b of document.querySelectorAll('#sheet button')) b.disabled = true
    // Says what it is waiting for: a page that only says "wait" looks broken on a slow line.
    const STEPS = { motion: '움직임 센서를 허용해 주세요', engine: 'AR 준비물을 받는 중', camera: '카메라를 허용해 주세요', monster: '소환진을 그리는 중' }
    const step = (name) => { button.textContent = STEPS[name]; clearTimeout(this.slowly); this.slowly = setTimeout(() => { if (button.isConnected && (name === 'engine' || name === 'monster')) button.textContent = `${STEPS[name]} · 조금만 더요` }, 9000) }
    step(DESKTOP || webxr || APP ? 'camera' : 'motion')
    try { navigator.storage?.persist?.().catch(() => {}) } catch { /* only a wish */ }
    try {
      // Both must be asked for inside the tap, before anything is awaited.
      let sound = Promise.resolve()
      try { sound = unlockSound() } catch (error) { console.warn('sound', error) }
      const motion = DESKTOP || webxr || APP ? null : askMotionPermission()
      const cleared = putAway()
      this.lighten()
      await motion
      // The camera wants the memory the pictures had. WebXR must not wait: it needs the tap.
      if (!DESKTOP && !webxr) await Promise.race([cleared, new Promise((ok) => setTimeout(ok, 1500))])
      sound.catch(() => {})
      await (DESKTOP ? startDesktop : APP ? startNative : webxr ? startXR : startAR)(document.getElementById('view'), {
        onReady: (world) => {
          this.stage = new Stage(world, this.save.light)
          this.effects = new Effects(this.stage.world)
          step('monster')
          this.loading.then(() => {
            this.effects.dress()
            this.hud.sheet(null)
            this.hud.show(true)
            this.find(purpose)
          }, () => this.fail(new Error('engine-timeout')))
        },
        onFrame: (dt) => this.frame(dt),
        onTracking: (status) => { this.tracking = status },
        onError: (error) => this.fail(error),
        onDrawn: (canvas, behind) => { const { shutter } = this; this.shutter = null; shutter?.(canvas, behind) },
        onStep: step,
        onPicture: (pixels, dt) => { const lamps = this.roomLight.feed(pixels, dt); if (lamps) this.stage?.lit(lamps) },
      })
    } catch (error) { this.fail(error) }
  },

  fail(error) {
    console.error(error)
    const message = String(error?.message || error)
    const known = {
      'motion-denied': '움직임 센서를 허용해야 몬스터가 방 안에 서 있을 수 있어요. 다시 시도를 눌러도 묻지 않으면 사파리를 완전히 닫았다가 다시 열어 주세요.',
      'camera-failed': APP ? '카메라를 켜지 못했어요. 카메라를 쓰는 다른 앱을 닫고 다시 시도하세요.' : '카메라를 켜지 못했어요. 사파리에서 열었는지, 카메라를 허용했는지 살펴봐 주세요.',
      'camera-denied': '카메라를 허용해야 몬스터가 방에 나타날 수 있어요. 설정에서 카메라를 켜고 다시 시도하세요. 영상은 폰 밖으로 나가지 않아요.',
      'no-ar': '이 아이폰은 AR을 쓸 수 없어요.',
      'session-ended': 'AR 화면이 닫혔어요.',
      'picture-lost': '폰의 메모리가 모자라 그림이 꺼졌어요. 다른 앱을 닫고 다시 시도해 주세요. 펫과 단계는 그대로 있어요.',
      'engine-timeout': '필요한 파일을 받지 못했어요. 인터넷 연결을 살펴봐 주세요.',
    }
    this.state = 'failed'
    this.hud.show(false)
    // On some phones a page opened from the home screen gets no camera, where Safari does.
    const elsewhere = alone() && !['motion-denied', 'session-ended', 'engine-timeout', 'picture-lost'].includes(message), clean = location.href.split('#')[0]
    this.hud.sheet({ solid: true, title: message === 'picture-lost' ? '화면이 끊겼어요' : '시작하지 못했어요', big: Object.hasOwn(known, message) ? known[message] : '무엇이 막았는지 알 수 없어요. 다시 시도해 보고, 그래도 안 되면 폰을 껐다 켜 주세요. 펫은 그대로 있어요.', small: Object.hasOwn(known, message) ? undefined : message.slice(0, 120), text: elsewhere ? '홈 화면에서 연 게임은 카메라가 막힐 때가 있어요. 그럴 때는 사파리에서 같은 주소를 열어 주세요. 펫은 보관한 글자로 데려갈 수 있어요.' : undefined,
      buttons: [...(APP && message === 'camera-denied' ? [{ text: '설정 열기', id: 'settings', do: () => tell('settings') }] : []), { text: '다시 시도', id: 'retry', plain: APP && message === 'camera-denied', do: () => location.reload() }, ...(elsewhere ? [{ text: '주소 복사하기', id: 'copy', plain: true, do: async (b) => { try { await navigator.clipboard.writeText(clean); b.textContent = '복사했어요' } catch { b.textContent = clean } } }, { text: '펫 보관하기', id: 'keep', plain: true, do: () => this.keeping(() => this.fail(error)) }] : [])] })
  },

  // ---- finding a place on the floor ---------------------------------------------
  // Known ones come in order, after that anyone may. One that got away comes back.
  nextOne() {
    const { save } = this
    if (this.purpose === 'king') return { species: this.king, variant: 0, form: null }
    if (this.purpose === 'deep' && save.run) return save.run.foe.shadow && this.pet ? shadowOf(this.pet) : save.run.foe
    if (!(save.next < COMERS.length)) {
      const one = drawNext(save.pets, save.level, Math.random, save.ends > 0, save.road, save.hunt?.row)
      save.next = one.at
      if (one.form) save.wild = one.form; else delete save.wild
      // Not the kind that has just come along once more, when the other sign is of another kind. Only here: showing a page changes nothing.
      const last = save.pets.at(-1)?.species, side = COMERS[save.side?.at]?.[0]
      if (last && side && side !== last && COMERS[one.at][0] === last) this.takeOther()
      if (save.side && save.pets.some((p) => p.species === COMERS[save.side.at]?.[0])) delete save.side // and no sign of an old friend stands there for ever: another one is drawn
      // Two alike are no choice. A rarer one, and one that got away, are worth more than that and stay.
      const [now, kept] = [save.next, save.side?.at].map((at) => COMERS[at] && { species: COMERS[at][0], variant: COMERS[at][1] })
      if (kept && temperOf(kept) === temperOf(now) && gradeOf(kept.species).from <= gradeOf(now.species).from && !this.owed(kept) && !this.lost(kept)) delete save.side
      store(save)
    }
    const [species, variant] = COMERS[save.next]
    return { species, variant, form: SPECIES[species].forms[save.wild] ? save.wild : null }
  },
  nextFoe() { const one = this.nextOne(), v = one.form ? { hint: SPECIES[one.species].forms[one.form].wild } : nature(one); return `다음 상대는 ${gradeOf(one.species).name} 등급 ${calledIn(one)}, ${this.save.level}단계예요. ${this.save.tries ? '지난 싸움으로 지쳐 있어요. ' : ''}${['', '내 소문을 들었대요. ', '내 소문을 듣고 벼르고 있어요. ', '내 소문을 듣고 단단히 벼르고 있어요. '][heard(this.save)]}${v.hint}` },
  gossip() { const said = gossip(this.save); return said ? [['퍼진 버릇', said]] : undefined },
  // Told once, when word of the player has first gone round.
  talk() {
    const { save } = this
    if (!heard(save) || save.seen.heard) return ''
    save.seen.heard = true; this.keep()
    return '내 소문이 퍼졌어요. 소문을 들은 상대는 내 버릇을 미리 알고 더 빨라요. 이기면 계약할 확률이 올라가고, 많이 맞거나 지면 소문이 가라앉아요.'
  },
  // ---- found in the room, not called: see modes/hunt.js ------------------------------
  huntButton() {
    const other = this.otherOne(), go = (b) => (this.stage ? this.find('hunt') : this.begin(b, 'hunt'))
    if (!other) return [{ text: '기척 따라가기', id: 'hunt', icon: 'hunt', do: go }]
    return [[this.nextOne(), 'hunt', go], [other, 'hunt2', (b) => { this.takeOther(); go(b) }]].map(([one, id, run]) => ({ sign: true, id, heart: !!this.pet && wishOf(this.pet).temper === temperOf(one), text: this.lost(one) ? `놓친 ${calledIn(one)}` : WAYS[temperOf(one)].hint, colour: gradeOf(one.species).colour, note: `${gradeOf(one.species).name}${this.owed(one) ? '\n이기면 꼭 계약' : this.save.pets.some((p) => p.species === one.species) ? '' : '\n새 종류'}`, do: run }))
  },
  // One that has been beaten and still went its way comes along for certain the next time: a hero the second, a legend the third.
  owed(one) { const n = this.save.pity?.[`${one.species}-${one.variant}`] || 0; return n > 0 && n >= Math.max(1, gradeOf(one.species).from > 9 ? (gradeOf(one.species).from > 12 ? 3 : 2) : 1) },
  // Two signs at a time, once the first monster has been met. The one not followed stays.
  otherOne() {
    const { save } = this, one = this.nextOne()
    if (!save.wins && !save.road) return null
    // After a meeting, two signs that both pass over what the pet longs for make room for one that does not; a rare one, and one still owed, stay.
    if (this.met && save.side) { const [species, variant] = COMERS[save.side.at], it = { species, variant }, t = this.pet && wishOf(this.pet).temper; if (t && temperOf(one) !== t && temperOf(it) !== t && SPECIES[species].grade < 3 && !this.owed(it) && !this.lost(it)) delete save.side }
    this.met = false
    const same = save.side && COMERS[save.side.at]?.[0] === one.species, want = this.pet && wishOf(this.pet).temper
    if (!save.side || same) { const side = drawOther(save.pets, save.level, save.next, Math.random, save.hunt?.row, save.road, want); if (side) save.side = side; else delete save.side; store(save) }
    if (!save.side) return null
    const [species, variant] = COMERS[save.side.at]
    return { species, variant, form: Object.hasOwn(SPECIES[species].forms, save.side.form) ? save.side.form : null }
  },
  takeOther() {
    const { save } = this, { at, form } = save.side
    save.side = { at: save.next, form: save.wild || null }
    save.next = at; if (form) save.wild = form; else delete save.wild
    save.tries = 0
    store(save)
  },
  lost(one) { return this.save.missed === `${one.species}-${one.variant}` },
  // Who it is shows only once it is found, unless it is one that got away.
  clue() {
    const { save } = this, row = save.hunt?.row || 0, help = helpOf(this.pet), two = !!this.otherOne()
    return `${two ? '어느 기척을 따라갈까요?' : '가까이에서 기척이 느껴져요.'} ${withEnd(this.pet.name, '이', '가')} 도와줘요: ${help.text}.${row > 1 ? ` ${row}번 연속으로 바짝 다가갔어요.${row > 2 ? ' 귀한 몬스터들이 관심을 보여요.' : ''}` : ''}${save.tries ? ' 상대는 지난 싸움으로 지쳐 있어요.' : ''}${['', ' 내 소문을 들었대요.', ' 내 소문을 듣고 벼르고 있어요.', ' 내 소문을 듣고 단단히 벼르고 있어요.'][heard(save)]}`
  },
  // `open`: seconds it takes to find its feet.
  huntFight(hunt, open) {
    const { save, pet } = this, { at, petAt } = hunt
    this.huntNear(hunt, true)
    const near = hunt.nearness, ready = hunt.hand()
    this.state = 'fight'
    save.fights++
    store(save)
    this.setMode(() => new FightMode(this, { anchor: { x: at.x, z: at.z }, level: save.level, boon: boonIn(save, RULES.hearts), pet, ...this.nextOne(), ease: this.set.pace === 'easy' ? 1.35 : 1, ready, ...this.mercy(), ...rumour(save), first: save.fights === 1 && !save.wins, spell: held(save), cut: cutOf(save), room: this.set.room, met: { yaw: at.yaw, open, near, pet: { x: petAt.x, z: petAt.z, yaw: petAt.yaw } } }))
    this.newSpell()
    pet.mood = moodAfter(pet); store(save)
  },
  newSpell() {
    const { save } = this, spell = held(save)
    if (spell === 'spark' || save.seen[`used-${spell}`]) return false
    save.seen[`used-${spell}`] = true; store(save); this.hud.call(SPELLS[spell].name, SPELLS[spell].how, 'power', 2.6)
    return true
  },
  huntFed(hunt, chance) {
    const { at, petAt, time, one } = hunt, { save } = this
    this.huntNear(hunt)
    const { beast, petBeast } = hunt.hand()
    this.state = 'bond'
    this.fighter = this.pet
    save.hunt.fed = Math.min(3, (save.hunt.fed || 0) + 1) // the next food works better; what a fight may bring is another matter
    this.keep()
    this.last = { fed: true, stats: { hurt: 0 }, time, mind: { reads: 0, fooled: 0 }, parts: [], chance, level: save.level, ...one }
    this.setMode(() => new BondMode(this, { beast, foe: at, chance, petBeast, pet: petAt, fed: true }))
  },
  // How near one dared to go, and how often in a row.
  huntNear({ at, nearness, temper }, struck = false) {
    const { save, hud } = this, far = Math.round(Math.hypot(at.x - this.body.x, at.z - this.body.z) * 100), { row = 0, top = 0 } = save.hunt || {}, well = nearness > 0.6, now = well ? row + 1 : row
    save.hunt = { ...save.hunt, row: now, top: Math.max(top, now) }
    this.met = true
    this.grant({ near: nearness, temper, how: struck ? 'strike' : 'feed' })
    if (well) { count(save, 'near'); save.seen[`near-${temper}`] = true }
    hud.call(nearness > 0.9 ? '숨결이 닿을 만큼!' : `${far}cm 앞까지`, struck && nearness >= 0.9 ? '갑옷을 두를 틈도 없었어요' : well && now > 1 ? `${now}번 연속${now > top && top > 0 ? ' · 신기록' : ''}` : well ? '' : '더 가까이 갈수록 좋아요', 'good', 1.6)
  },
  // Gone, let go, or the player has turned back.
  huntOver(how) {
    const { way, one } = this.mode || {}, { save, pet } = this, free = how === 'free', { row = 0, top = 0 } = save.hunt || {}, ran = this.mode?.fled > 0, near = this.mode?.nearness || 0
    this.setMode(null)
    const half = Math.floor(row / 2) // not all of it is lost
    if (how === 'back') { // turning back does not undo having been noticed
      if (ran) { save.hunt = { row: half, top }; save.missed = `${one.species}-${one.variant}`; this.keep() }
      return this.after()
    }
    this.state = 'sheet'
    const who = calledIn(one)
    if (free) { this.grant({ near, temper: temperOf(one), how: 'free' }); if (near > 0.6) nearer(pet, 1); save.tries = 0; save.hunt = { row, top }; delete save.next; delete save.wild; delete save.missed } else { save.hunt = { row: half, top }; save.missed = `${one.species}-${one.variant}` }
    this.keep()
    this.fetchSoon()
    this.hud.sheet({ title: free ? '보내 줬어요' : `${withEnd(who, '을', '를')} 놓쳤어요`, big: free ? `${withEnd(who, '이', '가')} 한 번 뒤돌아보고 갔어요.${near > 0.6 ? ` ${withEnd(pet.name, '이', '가')} 나를 조금 더 좋아하게 됐어요.` : ''}` : way.lost,
      text: free && this.wished || undefined, facts: !free && row > 1 ? [['연속 기록', `${row}번 → ${half}번`], ['최고 기록', `${top}번`]] : undefined, 
      buttons: [{ text: free ? '다음 기척 따라가기' : '다시 따라가기', id: 'again', icon: 'hunt', do: () => this.find('hunt') }, ...(this.otherOne() ? [{ text: '다른 기척 따라가기', id: 'hunt2', plain: true, do: () => { this.takeOther(); this.find('hunt') } }] : []), { text: '돌아가기', id: 'back', plain: true, do: () => this.after() }] })
  },
  // A kind never beaten before gives more time, one that won last time comes back tired.
  mercy() { if (this.purpose === 'king') return { fresh: !passedKing(this.save, this.king), tries: 0 }; return { fresh: !this.save.met[this.nextOne().species] && !this.nextOne().shadow, tries: this.purpose === 'deep' ? 0 : this.save.tries } },

  // Builds and draws the monster out of sight while the player looks for a place. Doing it at the
  // moment it appears would freeze the picture, and a freeze can cost the phone its place; see Stage.ready.
  prepare(purpose) {
    const { stage, companion: pet } = this
    const foe = this.nextOne(), { species, variant, form, evolved, shadow } = foe
    const beast = purpose !== 'care' ? new Beast(species, this.models[bodyKey(foe)], { variant, form, evolved, wild: true, shadow }) : null
    const petBeast = pet && new Beast(pet.species, this.models[bodyKey(pet)], { variant: pet.variant, scale: bodySize(pet), form: pet.form, evolved: pet.evolved, gift: pet.wears })
    for (const b of [beast, petBeast]) if (b) { b.root.position.set(0, -40, 0); stage.world.add(b.root) }
    beast?.wearPlates({ head: 1, left: 1, right: 1 })
    if (beast && (SPECIES[species].grade > 3 || shadow)) this.effects.heaven.prepare(stage.renderer)
    stage.ready([beast, petBeast].filter(Boolean).map((b) => b.root))
    this.shed(...[foe, pet, this.pet, this.pet && { ...this.pet, evolved: 1 }].filter(Boolean).map(bodyKey))
    this.ready = { purpose, pet, beast, petBeast, foe: calledIn(foe), shadow: !!shadow }
  },

  // purpose: 'fight' calls the next monster, 'care' calls the pet.
  find(purpose = 'fight') {
    this.setMode(null)
    this.hud.mute = false; this.wished = ''; this.joined = null
    this.purpose = purpose
    if (this.lacking().length) return this.bring(() => this.find(purpose))
    if (this.ready && (this.ready.purpose !== purpose || this.ready.pet !== (purpose === 'care' ? this.pet : this.companion) || ((purpose === 'deep' || purpose === 'king') && (this.ready.foe !== calledIn(this.nextOne()) || this.ready.shadow !== !!this.nextOne().shadow)))) {
      this.ready.beast?.dispose(); this.ready.petBeast?.dispose()
      this.ready = null
    }
    if (!this.ready) this.prepare(purpose)
    this.state = 'find'
    this.spot = null
    this.finding = 0
    this.called = 0
    this.hold = 0
    this.cramped = this.ease = 0
    this.body.wake()
    this.hud.sheet(null)
    this.seeking = 0
    this.seekBar()
    this.hud.crosshair('place')
  },
  // While a place is looked for: the way back for whoever has a pet to go back to.
  seekBar(...more) { this.hud.buttons([...more, ...(this.pet ? [{ text: '돌아가기', id: 'turnback', do: () => this.turnBack() }] : [])]) },
  turnBack() {
    const { hud, ready, purpose } = this
    ready?.beast?.dispose(); ready?.petBeast?.dispose(); this.ready = null // what it wears or how it looks may be changed meanwhile
    this.spot = null; this.called = 0; this.evolving = false
    this.effects.clearGate()
    hud.guide(''); hud.buttons([]); hud.crosshair('off')
    if (purpose === 'deep' && this.save.run) this.deep(); else if (purpose === 'king') this.sky(); else this.after()
  },

  updateFind(dt) {
    const { hud, body, stage, effects } = this
    effects.update(dt, null, body)
    this.finding += dt
    // Called before everything had been drawn once: it still comes, a little later, instead of coming with a jolt.
    if (this.called && !body.steady) this.called = 0
    if (this.called) {
      this.called += dt
      if (!stage.queue.length || this.called > 2) return this.summon()
      effects.gate(this.spot, { size: 0.75, strength: 1, hold: 0.25 })
      return hud.guide('소환진이 열리고 있어요', '한 걸음 뒤에서 기다리세요')
    }
    if (!body.steady) {
      this.spot = null
      this.seeking = (this.seeking || 0) + dt
      // The longer it takes, the more there is to say about why.
      const dark = this.roomLight.now && this.roomLight.now.level < 0.12
      const hint = dark ? '방이 어두워요. 불을 켜 주세요' : this.seeking < 7 ? '무늬가 있는 바닥이 좋아요' : this.seeking < 14 ? '폰을 들고 옆으로 한 걸음 움직여 보세요' : '하얗거나 번들거리는 바닥은 잘 안 돼요. 깔개나 책을 놓아 보세요'
      hud.guide('바닥을 비추고 천천히 움직여 주세요', hint)
      return
    }
    this.seeking = 0
    this.stats.found ??= this.stats.time
    const p = stage.floorAhead(body), near = this.set.room !== 'wide' ? 1 : 1.4
    const ok = p && p.distance > near && p.distance < 3.2
    this.spot = ok ? p : null
    if (!ok) this.ease = 0
    // Whoever keeps pointing at the floor right before their feet may have no more of it.
    if (this.purpose !== 'care' && this.set.room === 'wide' && this.cramped < 99 && p && p.distance <= near && p.distance > 0.8 && (this.cramped += dt) > 3) {
      this.cramped = 99
      this.seekBar({ text: '방이 좁아요', id: 'cramped', do: () => { this.save.set = { ...this.set, room: 'small' }; this.keep(); this.obey(); this.seekBar(); play('knot') } })
    }
    if (!p || p.distance >= 3.2) hud.guide('바닥을 비춰 주세요', this.set.room !== 'wide' ? '한 걸음 반쯤 앞이 좋아요' : '두 걸음쯤 앞이 좋아요')
    else if (!ok) hud.guide('조금 더 멀리 비춰 주세요', this.purpose === 'care' || this.purpose === 'hunt' ? '펫이 나올 자리예요' : '몬스터가 나올 자리예요')
    else if (this.purpose === 'hunt') { // nothing is called here, so nothing has to be touched
      hud.guide('그대로 비추고 있으세요', '주변에 부딪힐 것이 없는지 보세요'); effects.gate(p, { size: 0.45, strength: 0.5, hold: 0.25 })
      if ((this.ease += dt) > 0.9) this.called = 1e-6
    }
    else { hud.guide('여기에 부르려면 화면을 누르세요', '주변에 부딪힐 것이 없는지 보세요'); effects.gate(p, { size: 0.55, strength: 0.7, hold: 0.25 }) }
  },

  summon() {
    if (!this.spot) return
    const { save, ready, effects } = this, pet = this.purpose === 'care' ? this.pet : this.companion
    this.ready = null
    // Long fins need room: a creature of the air comes out a little further on, over whatever stands there.
    const care = this.purpose === 'care' || this.purpose === 'hunt', air = kindOf(care ? pet : this.nextOne()).floats ? (care ? 1.3 : 1.75) - this.spot.distance : 0
    if (air > 0) { const k = 1 + air / Math.max(0.3, Math.hypot(this.spot.x - this.body.x, this.spot.z - this.body.z)); this.spot = { ...this.spot, x: this.body.x + (this.spot.x - this.body.x) * k, z: this.body.z + (this.spot.z - this.body.z) * k } }
    this.hud.guide('')
    this.hud.buttons([])
    if (this.purpose === 'hunt') {
      this.state = 'hunt'
      effects.gate(this.spot, { colour: ready.petBeast.glowColour, size: 0.8, hold: 1.8 })
      const at = { ...this.spot, yaw: Math.atan2(this.body.x - this.spot.x, this.body.z - this.spot.z) }
      this.setMode(() => new HuntMode(this, { ...ready, at, one: this.nextOne(), row: save.hunt?.row || 0 }))
      return
    }
    if (this.purpose === 'care') {
      this.state = 'care'
      effects.gate(this.spot, { colour: ready.petBeast.glowColour, size: 0.8, hold: 1.8 })
      const at = { ...this.spot, yaw: Math.atan2(this.body.x - this.spot.x, this.body.z - this.spot.z) }
      this.setMode(() => new CareMode(this, { beast: ready.petBeast, pet, at }))
      return
    }
    this.state = 'fight'
    save.fights++
    store(save)
    const run = this.purpose === 'deep' && save.run, deep = run && { gate: run.gate, power: powerAt(run.gate), rush: rushAt(run.gate) * (vowed(run, 'hurry') ? 0.88 : 1), gifts: run.gifts, hearts: { now: run.now, max: run.max }, bite: biteAt(run.gate), dry: vowed(run, 'dry'), keen: vowed(run, 'open'), mute: vowed(run, 'mute'), knows: run.knows }
    this.setMode(() => new FightMode(this, { deep, anchor: this.spot, level: run ? levelAt(run.gate) : this.purpose === 'king' ? kingLevel(save, this.king) : save.level, boon: run ? null : boonIn(save, RULES.hearts), ...(this.purpose === 'king' && { rush: KINGS.find((k) => k.id === this.king).rush }), pet, ...this.nextOne(), ...(run && run.foe.shadow && { shadow: this.pet.name }), ease: this.set.pace === 'easy' ? 1.35 : 1, ready, ...this.mercy(), ...(this.purpose === 'fight' && rumour(save)), spell: held(save), cut: cutOf(save), first: save.fights === 1 && !save.wins, room: this.set.room }))
    if (!this.newSpell() && this.purpose === 'fight' && heard(save)) this.hud.call('소문을 듣고 왔다', '늘 하던 대로 하면 읽혀요', 'read', 2.2)
    if (pet) { pet.mood = this.purpose === 'fight' ? moodAfter(pet) : 0; store(save) } // the good mood goes into this fight
  },

  // ---- after a fight --------------------------------------------------------------
  // What was won is kept at once, before anybody has seen the monster fall: a phone may end the page at any moment.
  settle(mode) {
    const { fight } = mode, { save } = this, { run } = save
    this.tell(fight)
    this.last = { stats: { ...fight.stats }, time: fight.time, mind: { reads: fight.mind.reads, fooled: fight.mind.fooled }, parts: fight.bondParts(save.failed), chance: fight.bondChance(save.failed), level: fight.level, variant: mode.variant, species: fight.species, form: fight.form }
    if (this.purpose === 'fight' || this.purpose === 'hunt') spread(save, fight.result === 'won', fight.stats.hurt, fight.mind.tale)
    if (fight.result === 'lost') return this.keep()
    save.won = wonWith(save, fight.spell)
    save.wins++
    if (this.purpose === 'deep' && run) this.through(fight, run)
    else if (this.purpose === 'king') { this.newly = acknowledge(save, this.king); this.fighter = this.pet; if (this.fighter) this.teach(this.fighter, 1) }
    else {
      save.tries = 0
      save.met[fight.species] = true
      if (isKeeper(fight.species)) save.seen[metAs({ species: fight.species, variant: mode.variant })] = true
      this.fighter = this.pet // whoever fought may learn something afterwards
      if (this.fighter) this.teach(this.fighter, 1)
      if (this.purpose === 'hunt' || this.purpose === 'fight') this.grant({ how: 'won', hurt: fight.stats.hurt })
      if (this.purpose !== 'deep' && this.owed(this.last)) { this.last.chance = 1; this.last.parts = [['지난번에도 이긴 상대라서', 1]] }
      if (this.purpose !== 'deep') { const k = `${this.last.species}-${this.last.variant}`; save.pity = { ...save.pity, [k]: Math.min(9, (save.pity?.[k] || 0) + 1) } }
      save.failed++ // counts as a miss until it comes along, so that a page lost now costs nothing
    }
    this.keep()
  },
  fightOver(mode) {
    this.note()
    const { fight } = mode
    const { save, hud } = this
    if (this.purpose === 'deep' && save.run) return this.gateOver(fight)
    if (this.purpose === 'king') return this.kingOver(fight)
    if (fight.result === 'lost') {
      const again = this.purpose === 'hunt' ? 'hunt' : 'fight'
      save.tries++
      store(save)
      this.state = 'sheet'
      hud.fight(false)
      const s = fight.stats
      const tip = advice(fight)
      const show = () => hud.sheet({ title: '이번에는 졌어요', medal: medalOf(this.last), big: tip, facts: [['남은 상대 체력', `${Math.ceil((fight.foe.hp / fight.foe.hpMax) * 100)}%`], ['피한 공격', `${s.dodged}번`], ...this.readings(this.last.mind), ...(fight.heard ? [['내 소문', '가라앉았어요']] : [])],
        buttons: [{ text: again === 'hunt' ? '다시 기척 따라가기' : '다시 싸우기', id: 'again', do: () => this.find(again) },
          // Lost again and again: the slower pace is one touch away, and costs nothing.
          ...(save.tries >= 3 && this.set.pace !== 'easy' ? [{ text: '천천히 싸우기', id: 'slower', plain: true, do: () => { save.set = { ...this.set, pace: 'easy' }; this.keep(); this.obey(); this.find(again) } }] : []),
          ...this.runeButton(show), ...(this.pet ? [{ text: '돌아가기', id: 'back', quiet: true, do: () => this.after() }] : [])] })
      show()
      return
    }
    this.state = 'bond'
    const { beast, petBeast } = mode, { chance } = this.last
    mode.beast = mode.petBeast = null // the same bodies go on into the next part
    this.setMode(() => new BondMode(this, { beast, foe: fight.foe, chance, petBeast, pet: fight.pet }))
  },

  // What of this fight goes into the footsteps, see trail.js.
  tell(fight) {
    const { save } = this, s = fight.stats, won = fight.result === 'won' && fight.level >= 3
    count(save, 'perfect', s.perfect); count(save, 'broken', s.broken); count(save, 'fooled', fight.mind.fooled)
    count(save, 'whole', won && !s.hurt ? 1 : 0); count(save, 'swift', won && fight.time / fight.ease < 30 ? 1 : 0)
  },
  readings: ({ reads, fooled }) => (reads ? [['버릇을 읽힘 · 허를 찌름', `${reads}번 · ${fooled}번`]] : []),

  // Kept the moment it says yes, with the name of its kind until it is given one.
  joins() {
    const { save, last } = this
    save.failed = save.tries = 0
    if (save.hunt) delete save.hunt.fed
    if (save.pity) delete save.pity[`${last.species}-${last.variant}`]
    if (!last.fed || save.level <= save.wins + 2) save.level = Math.max(save.level, last.level + 1) // food alone does not lead on to stronger ones than the player can fight
    if (this.purpose !== 'deep' && save.next === save.road && save.road < ROUTE.length) save.road++
    delete save.next
    delete save.wild
    delete save.missed
    const pet = { species: last.species, variant: last.variant, name: nature(last).name, met: Date.now(), tricks: [nature(last).native], wins: 0, mood: 0, born: last.level, ...(last.form && { form: last.form }) }
    this.teach(pet, 0, lessonsFor(last.level))
    if (last.fed) this.grant({ how: 'friend' })
    save.pets.push(pet) // whoever came along so far stays at the player's side
    this.joined = pet
    this.keep()
  },
  bondOver(end) {
    const { hud, last } = this
    this.state = 'sheet'
    const s = last.stats
    // What the chance was made of, so that the player can find a way of their own to raise it.
    const facts = last.fed ? [['계약할 확률', `${Math.round(last.chance * 100)}%`]] : [['걸린 시간', `${Math.round(last.time)}초`], ['맞은 횟수', `${s.hurt}번`], ...this.readings(last.mind), ['계약할 확률', `${Math.round(last.chance * 100)}%`],
      ...last.parts.filter(([, v]) => Math.abs(v) >= 0.005).map(([k, v]) => [`· ${k}`, `${v > 0 ? '+' : '−'}${Math.round(Math.abs(v) * 100)}%`])]
    if (end === 'fled') {
      hud.sheet({ title: '놓쳤어요', big: last.fed ? (last.chance >= 0.7 ? '아까워요, 거의 다 됐는데! 마음이 흔들렸으니 다음 먹이는 10% 더 잘 통해요.' : '더 가까이 다가가서 주면 확률이 더 높아요. 다음 먹이는 10% 더 잘 통해요.') : (this.owed(last) ? '마음은 거의 열렸어요. 다시 만나서 이기면 꼭 계약해요!' : '마음이 조금 열렸어요. 몇 번 더 이기면 꼭 계약해요. 그때까지 확률도 20%씩 올라가요.'), facts, buttons: [{ text: this.fighter ? '다음' : '다시 만나러 가기', id: 'again', do: () => this.lessons([this.fighter]) }] })
      return
    }
    this.christen(this.joined, facts.filter(([k]) => !k.startsWith('·')), () => this.lessons([this.fighter || this.joined]))
  },

  // The choice is dealt at once and kept, so leaving the page neither loses it nor deals a new one.
  // One that knows all it can hold is not asked again: from then on the player changes it whenever they like, see `relearn`.
  teach(pet, wins, times = 1) { pet.wins += wins; if (wins) nearer(pet, wins); if (pet.tricks.length < SLOTS) { pet.offered = offer(pet); pet.more = times - 1 } },

  // Onwards after a fight: the next gate, the pet, or the search. News waits for another time when a pet has just grown.
  goOnwards() {
    const on = () => (this.purpose === 'deep' && this.save.run ? this.deep() : !this.stage ? this.home() : this.pet ? this.after() : this.find()), grew = this.grew
    this.grew = false
    if (grew) on(); else this.handOver(on)
  },
  // One lesson each, then on to what comes next.
  // After the very first win there is enough that is new: the question waits for the second.
  asks(pet) { return !!pet.offered?.length && (this.save.wins > 1 || this.save.pets.length > 2) },
  lessons(pets, done = () => this.goOnwards()) {
    const [pet, ...others] = pets.filter(Boolean)
    if (!pet) return done()
    if (ripe(pet)) return this.ripen(pet, () => this.lessons(pets, done))
    if (pet.offered?.length && !this.asks(pet)) return this.lessons(others, done)
    const next = () => {
      if (pet.more > 0 && pet.tricks.length < SLOTS) { pet.more--; pet.offered = offer(pet); this.keep(); return this.lessons(pets, done) }
      delete pet.offered; delete pet.more; this.keep(); this.lessons(others, done)
    }
    if (!pet.offered?.length || pet.tricks.length >= SLOTS) return next() // an older save may still hold a question for one that is full
    const last = pet.tricks.length === SLOTS - 1
    this.hud.sheet({ solid: !this.stage, title: `${withEnd(pet.name, '이', '가')} 하나를 배워요`, big: last ? '이것으로 네 가지를 모두 채워요. 다음부터는 살펴보기에서 언제든 다른 것으로 바꿀 수 있어요.' : `펫은 싸울 때 알아서 상대를 물어요. 배운 것끼리 이어지면 싸우는 법이 달라져요.${pet.more ? ` 높은 단계에서 만나서 ${pet.more}개를 더 골라요.` : ''}`,
      cards: pet.offered.map((t, i) => ({ id: `trick${i}`, sign: t, title: TRICKS[t].name, text: about(t, pet.species), do: () => { learn(pet, t); play('chirp'); next() } })) })
  },
  // Any of what it does not know for any of what it does, as often as the player likes.
  relearn(pet, back) {
    this.hud.sheet({ solid: true, title: '무엇을 배울까요?', big: `지금 배운 것: ${pet.tricks.map((t) => TRICKS[t].name).join(', ')}. 고른 것과 하나를 바꿔요.`,
      cards: Object.keys(TRICKS).filter((t) => !pet.tricks.includes(t)).map((t) => ({ id: `new-${t}`, sign: t, title: TRICKS[t].name, text: about(t, pet.species), do: () => this.forget(pet, t, () => { this.keep(); back() }) })),
      buttons: [{ text: '돌아가기', id: 'back', plain: true, do: back }] })
  },

  // Once in its life a pet grows, in one of two ways. In the room the player sees it happen.
  ripen(pet, next) {
    const { hud, effects, stage } = this
    hud.sheet({ solid: !stage, title: `${withEnd(pet.name, '이', '가')} 자랄 때가 됐어요`, big: '생김새와 기술이 달라져요. 한 번 고르면 바꿀 수 없어요.',
      cards: Object.entries(SPECIES[pet.species].forms).map(([id, f]) => ({ id: `form-${id}`, title: f.name, picture: { alt: '', into: (show) => show(grownFace({ species: pet.species, variant: pet.variant, form: id })) }, text: f.text, do: () => {
        pet.form = id
        this.grew = true
        count(this.save, 'grown')
        this.keep()
        play('bond')
        const body = pet === this.fighter && this.mode?.petBeast
        if (!body) return next()
        hud.sheet(null)
        hud.hold(0)
        hud.crosshair('off')
        hud.call(f.name, '', 'good', 2.4)
        body.grow(id)
        this.stage.ready([body.root])
        body.wait = () => this.stage.queue.length > 0
        body.sizeAim = bodySize(pet)
        const at = { x: body.root.position.x, y: 0.5, z: body.root.position.z }
        effects.ring(at, body.glowColour, 1.4)
        effects.burst(at, { count: 60, colour: body.glowColour, speed: 1.6, size: 0.06, life: 1.1, fall: -0.2 })
        this.scene = { left: 3, at, next }
      } })) })
  },

  // The last change: a whole new body. It happens in the room, and only when the player wants it.
  evolveButton() { const { pet } = this; return pet && evolves(pet) ? [{ text: `${withEnd(pet.name, '이', '가')} 진화할 수 있어요`, id: 'evolve', icon: 'evolve', marked: true, plain: true, do: () => this.offerChange() }] : [] },
  offerChange() {
    const { pet } = this, to = { ...pet, evolved: 1 }, back = () => { this.evolving = false; if (this.stage) this.after(); else this.home() }
    this.hud.sheet({ solid: !this.stage, picture: this.stage ? undefined : this.portrait({ view: 'wide', foe: { species: pet.species, variant: pet.variant, form: pet.form, evolved: 1, shadow: true } }, ''), title: '본모습이 깨어나려 해요', big: `${withEnd(pet.name, '은', '는')} ${withEnd(natureOf(to).name, '이', '가')} 돼요. 몸이 바뀌고 새 힘을 얻어요. 자란 모습과 배운 것은 그대로예요.`,
      long: [roarOf(pet.species)], buttons: [{ text: '방에서 진화시키기', id: 'change', do: (b) => { this.evolving = true; if (this.stage) this.find('care'); else this.begin(b, 'care') } }, { text: '나중에', id: 'later', plain: true, do: back }] })
  },
  // Its new body, made ready out of sight before anything is seen to happen.
  nextBody() {
    const { pet, stage } = this, to = { ...pet, evolved: 1 }, model = this.models[bodyKey(to)]
    if (!evolves(pet) || !model) return null
    const beast = new Beast(pet.species, model, { variant: pet.variant, scale: bodySize(pet), form: pet.form, evolved: 1, gift: pet.wears })
    beast.root.position.set(0, -40, 0)
    stage.world.add(beast.root); stage.ready([beast.root])
    return beast
  },
  // Who drops by while another one rests with the player: the closer to them, the more often. Not the same twice in a row.
  guestPet(host) {
    const others = this.save.pets.filter((p) => p !== host && p.name), fresh = others.filter((p) => p !== this.lastGuest), from = fresh.length ? fresh : others
    if (!from.length) return null
    let k = Math.random() * from.reduce((n, p) => n + 1 + tieOf(p), 0)
    return (this.lastGuest = from.find((p) => (k -= 1 + tieOf(p)) < 0) || from[0])
  },
  guestBody(pet) {
    const key = bodyKey(pet), model = this.models[key]
    if (!model) return null
    const beast = new Beast(pet.species, model, { variant: pet.variant, scale: bodySize(pet), form: pet.form, evolved: pet.evolved, gift: pet.wears })
    beast.root.position.set(0, -40, 0)
    this.stage.world.add(beast.root); this.stage.ready([beast.root])
    return beast
  },
  changed(pet) { pet.evolved = 1; this.evolving = false; this.keep() },

  forget(pet, trick, next) {
    this.hud.sheet({ solid: !this.stage, title: '무엇을 잊을까요?', big: `새로 배울 것: ${TRICKS[trick].name}. ${about(trick, pet.species)}`,
      cards: pet.tricks.map((t, i) => ({ id: `forget${i}`, sign: t, title: TRICKS[t].name, text: about(t, pet.species), do: () => { learn(pet, trick, t); play('chirp'); next() } })),
      buttons: [{ text: '그대로 두기', id: 'asis', plain: true, do: next }] })
  },

  // Whoever has just come along can be taken out at once.
  newcomer() {
    const { joined, save } = this, i = save.pets.indexOf(joined)
    return i < 0 || i === save.active ? [] : [{ text: `새 친구 ${withEnd(joined.name, '과', '와')} 가기`, id: 'newcomer', icon: 'swap', plain: true, do: () => { save.active = i; this.joined = null; this.keep(); this.lessons([joined], () => this.after()) } }]
  },
  after() {
    const { pet, save } = this
    if (!pet) return this.find()
    if (ripe(pet)) return this.lessons([pet]) // a wish may have been all that was missing
    this.state = 'sheet'
    this.purpose = 'fight' // before asking who comes next
    this.fetchSoon()
    const known = `partner-${pet.species}`, first = !save.seen[known]
    save.seen[known] = true
    this.keep()
    const said = this.wished || this.unkept(), talk = !said && !first && this.talk() // word of the player is told at length once; the list of it waits until the next time
    this.hud.sheet({ title: `${withEnd(pet.name, '과', '와')} 함께`, ...(!first && { medal: medalOf(pet) }), grow: first ? undefined : this.growing(pet), wish: first ? undefined : this.wish(pet),
      big: first ? '싸울 때 아래 두 단추를 누르면 펫이 기술을 써요.' : this.clue(), long: first ? SPECIES[pet.species].skills.map(([id, name]) => [name, SKILLS[id]]) : undefined, text: said || talk || this.tidings(),
      // Only what bears on the next fight, so that the button for it stays in sight; the rest is on the pet's page.
      facts: first && !pet.mood ? undefined : (!talk && this.gossip()) || this.about(pet).filter(([k]) => k === '기분'),
      buttons: [...this.huntButton(), ...this.newcomer(), ...this.evolveButton(),
        { text: this.restWords(pet), id: 'rest', icon: 'rest', plain: true, do: () => this.find('care') }, ...this.deepButton(), ...this.kingButton(),
        { text: '살펴보기', id: 'about', tile: 'about', do: () => this.profile() },
        { text: '불러서 연습', id: 'again', tile: 'fight', do: () => this.find('fight') },
        ...(save.pets.length > 1 ? [{ text: '펫 바꾸기', id: 'swap', tile: 'swap', note: `${save.pets.length}마리`, do: () => this.choose(() => this.after()) }] : []),
        ...this.shelves(), ...this.runeButton(() => this.after()).map((r) => ({ ...r, quiet: false, tile: 'rune', text: '룬', note: r.text.replace('룬: ', '') })), this.keepTile(), { text: '설정', id: 'set', quiet: true, do: () => this.setting(() => this.after()) }] })
  },

  // ---- the four gates of the sky --------------------------------------------------------
  kingButton() { const { save } = this; return heaven(save) ? [{ text: `하늘 문 · ${kingsOf(save).length} / ${KINGS.length}${!save.seen.sky ? ' · 새로 열렸어요' : ''}`, id: 'sky', icon: 'sky', plain: true, do: () => this.sky() }] : [] },
  sky(keep = false) {
    const { save, hud } = this, now = boon(save), next = waiting(save)
    this.state = 'sheet'; this.purpose = 'fight'
    if (!save.seen.sky) { save.seen.sky = true; this.keep() }
    hud.sheet({ solid: !this.stage, keep, emblem: ['sky', '#d08a3c'], title: '하늘 문', big: '하늘의 네 귀퉁이를 지키는 이들이에요. 계약하는 상대가 아니라, 겨뤄서 인정받는 상대예요.', text: now ? `지금은 ${withEnd(SPECIES[now.id].name, '이', '가')} 빌려준 힘을 지니고 있어요. 깊은 문에서는 쓸 수 없어요.` : '이기면 힘을 하나 빌려줘요. 깊은 문 밖의 싸움에서 늘 함께해요.',
      cards: KINGS.map((k) => ({ id: `king-${k.id}`, picture: openKing(save, k.id) ? { alt: '', into: (show) => show(kingFace(k.id)) } : { alt: '', shape: true, into: (show) => show(kingFace(k.id)) }, on: now === k, title: openKing(save, k.id) ? `${SPECIES[k.id].name} · ${k.side} 하늘` : `${k.side} 하늘`, text: passedKing(save, k.id) ? `${k.gift}. ${lent(k)}` : openKing(save, k.id) ? '기다리고 있어요.' : save.level < k.from ? `${k.from}단계부터 만날 수 있어요.` : `먼저 ${SPECIES[next.id].name}에게 인정받아야 해요.`, do: () => (openKing(save, k.id) ? this.kingPage(k) : this.sky(true)) })),
      buttons: [{ text: '돌아가기', id: 'back', plain: true, do: () => (this.stage ? this.after() : this.home()) }] })
  },
  kingPage(k) {
    const { save, hud } = this, one = SPECIES[k.id], done = passedKing(save, k.id), carried = boon(save) === k
    this.fetchBody(k.id)
    hud.sheet({ solid: !this.stage, picture: this.stage ? undefined : this.portrait({ view: 'wide', pet: { species: k.id, variant: 0 } }, one.name), title: one.name, big: one.story, text: `${done ? '' : '이기면 빌려주는 힘은 '}${k.gift}. ${lent(k)}`,
      buttons: [...(done && !carried ? [{ text: '이 힘을 지니기', id: 'carry', do: () => { save.boon = k.id; this.keep(); play('knot'); this.sky() } }] : []), { text: done ? '다시 겨루기' : '겨루기', id: 'down', plain: done && !carried, do: (b) => this.face(k, b) }, { text: '돌아가기', id: 'back', quiet: true, do: () => this.sky() }] })
  },
  face(k, button) { this.king = k.id; if (this.stage) this.find('king'); else { this.purpose = 'king'; this.begin(button, 'king') } },
  kingOver(fight) {
    const { hud } = this, k = KINGS.find((q) => q.id === this.king), { name } = SPECIES[k.id], s = fight.stats
    this.state = 'sheet'
    hud.fight(false)
    const facts = [['피한 공격', `${s.dodged}번`], ['맞은 횟수', `${s.hurt}번`], ...this.readings(this.last.mind)]
    if (fight.result === 'lost') return hud.sheet({ title: `${withEnd(name, '은', '는')} 물러서지 않았어요`, big: advice(fight), facts: [['남은 상대 체력', `${Math.ceil((fight.foe.hp / fight.foe.hpMax) * 100)}%`], ...facts],
      buttons: [{ text: '다시 겨루기', id: 'again', do: () => this.find('king') }, { text: '돌아가기', id: 'back', plain: true, do: () => this.after() }] })
    play('bond')
    const last = this.newly && kingsOf(this.save).length === KINGS.length
    hud.sheet({ title: `${withEnd(name, '이', '가')} 고개를 숙였어요`, big: last ? '네 하늘이 모두 나를 알아보았어요.' : this.newly ? `“지나가도 좋다.” ${withEnd(name, '이', '가')} 힘을 빌려주었어요.` : '좋은 겨루기였다는 듯 웃고 있어요.', text: this.newly ? `${k.gift}. ${lent(k)} 이제부터 지니고 다녀요.` : this.tidings(), facts,
      buttons: [{ text: '다음', id: 'again', do: () => this.lessons([this.fighter]) }] })
  },

  // ---- the deep gates ----------------------------------------------------------------
  deepButton() { const { save } = this; return open(save) ? [{ text: save.run ? `깊은 문 이어 가기 · ${nth(save.run.gate)}` : `깊은 문${save.deep ? ` · 가장 깊이 ${nth(save.deep)}` : ''}`, id: 'deep', icon: 'deep', plain: true, do: () => this.deep() }] : [] },
  welcome(next) {
    this.save.seen.deep = true
    this.keep()
    play('bond')
    this.hud.sheet({ solid: !this.stage, title: '깊은 문이 열렸어요', big: `몬스터가 이어서 나오고, 다음 싸움은 남은 하트로 해요. 문을 지날 때마다 축복 셋 중 하나를 골라 쌓아 가요.`, text: `문 ${DEEP.claim}개를 지날 때마다 쓰러뜨린 몬스터 하나를 골라 바로 계약해요. 언제든 쉬었다가 이어 갈 수 있지만, 지면 처음부터예요. ${nth(DEEP.last)} 문 뒤에 무엇이 있는지는 아무도 몰라요.`,
      buttons: [{ text: '들어가 보기', id: 'deep', do: () => this.deep() }, { text: '나중에', id: 'later', plain: true, do: next }] })
  },
  // Between two gates. Whatever is still to be chosen comes first, also after the page was closed.
  deep() {
    const { save, hud, pet } = this, { run } = save
    this.fetchSoon()
    this.state = 'sheet'
    save.seen.deep = true // found without being told
    this.purpose = 'deep'
    const away = () => { this.purpose = 'fight'; if (this.stage) this.after(); else this.home() }
    if (!run) {
      return hud.sheet({ solid: !this.stage, emblem: ['deep', '#7a5bd0'], title: '깊은 문', big: '몬스터가 이어서 나오고, 다음 싸움은 남은 하트로 해요. 문을 지날 때마다 축복 셋 중 하나를 골라요.', text: `문 ${DEEP.claim}개를 지날 때마다 쓰러뜨린 몬스터 하나와 바로 계약해요. 지면 처음부터예요.`,
        facts: save.deep ? [['가장 깊이 간 곳', `${nth(save.deep)} 문`], ...(save.ends ? [['그림자를 이긴 횟수', `${save.ends}번`], ['가장 무거운 맹세', save.vowed ? `${save.vowed}개` : '아직 없어요']] : [])] : undefined,
        buttons: [{ text: '들어가기', id: 'down', do: (b) => { save.run = enter(save.pets); this.keep(); this.descend(b) } }, { text: `오늘의 문${save.day?.of === today() && save.day.best ? ` · ${nth(save.day.best)} 문까지` : ''}`, id: 'day', plain: true, do: () => this.daily() },
          ...(save.ends ? [{ text: '맹세하고 들어가기', id: 'vow', plain: true, do: () => this.vow() }] : []), ...this.runeButton(() => this.deep()), ...(save.pets.length > 1 ? [{ text: '펫 바꾸기', id: 'swap', quiet: true, do: () => this.choose(() => this.deep()) }] : []), { text: '돌아가기', id: 'back', quiet: true, do: away }] })
    }
    if (run.ending) return this.ending()
    if (run.claims > 0) return this.claim()
    if (run.offered?.length) {
      return hud.sheet({ solid: !this.stage, title: `${nth(passed(run))} 문을 지났어요`, big: '축복 하나를 고르세요. 이번 길이 끝날 때까지 이어져요.',
        cards: run.offered.map((id) => ({ id: `gift-${id}`, sign: id, title: GIFTS[id].name + (run.gifts[id] ? ` · ${run.gifts[id] + 1}겹째` : ''), text: GIFTS[id].text, do: () => { take(run, id); this.keep(); play('knot'); this.deep() } })) })
    }
    const mine = Object.entries(run.gifts).map(([id, n]) => GIFTS[id].name + (n > 1 ? ` ${n}겹` : '')).join(', '), foe = this.nextOne(), hint = foe.shadow ? '이 길에서 내가 보인 버릇을 모두 알고 있어요. 늘 하던 것과 다르게 움직이세요.' : foe.form ? SPECIES[foe.species].forms[foe.form].wild : nature(foe).hint
    hud.sheet({ solid: !this.stage, picture: this.stage ? undefined : this.portrait({ view: 'wide', pet, foe }, ''), medal: this.stage && !foe.shadow ? medalOf(foe) : undefined, title: `${run.day ? '오늘의 문 · ' : ''}${nth(run.gate)} 문`, big: `${foe.shadow ? `${pet.name}의 그림자가` : `${isKeeper(foe.species) ? '문지기 ' : ''}${withEnd(calledIn(foe), '이', '가')}`} 기다려요. ${hint}`,
      text: biteAt(run.gate) > 1 ? '여기부터는 한 번 맞을 때마다 하트를 두 칸 잃어요.' : undefined,
      facts: [['남은 하트', `${run.now} / ${run.max}`], ...(run.vows?.length ? [['걸린 맹세', run.vows.map((id) => VOWS[id].name).join(', ')]] : []), ...(mine ? [['받은 축복', mine]] : []), ['다음 계약', `${DEEP.claim - passed(run) % DEEP.claim}번 더 이기면`]],
      buttons: [{ text: '들어가기', id: 'down', do: (b) => this.descend(b) }, { text: '쉬었다 가기', id: 'back', plain: true, do: away }, ...this.runeButton(() => this.deep()),
        ...(save.pets.length > 1 ? [{ text: '펫 바꾸기', id: 'swap', quiet: true, do: () => this.choose(() => this.deep()) }] : []), { text: '이 길 끝내기', id: 'leave', quiet: true, do: () => this.leave() }] })
  },
  leave() {
    const { save, hud } = this
    hud.sheet({ solid: !this.stage, title: '이 길을 끝낼까요?', big: '받은 축복은 사라지고, 다음에는 첫 문부터 가요. 계약한 몬스터와 기록은 그대로예요.',
      buttons: [{ text: '이어 가기', id: 'stay', do: () => this.deep() }, { text: '끝내기', id: 'end', plain: true, do: () => { delete save.run; this.keep(); this.deep() } }] })
  },
  // The way of the day: the same for everyone, and gone tomorrow.
  daily() {
    const { save, hud } = this, day = today(), vows = vowsOf(day), been = save.day?.of === day
    hud.sheet({ solid: !this.stage, title: '오늘의 문', big: '나오는 몬스터와 축복, 걸리는 맹세가 날마다 바뀌어요. 하루에 몇 번이든 들어갈 수 있어요.',
      facts: [...vows.map((id) => [VOWS[id].name, VOWS[id].text]), ['오늘 가장 깊이 간 곳', been && save.day.best ? `${nth(save.day.best)} 문` : '아직 없어요']],
      buttons: [{ text: '들어가기', id: 'down', do: (b) => { if (!been) { const last = save.day?.last || save.day?.of || ''; save.day = { of: day, best: 0, last: day > last ? day : last }; if (day > last) count(save, 'days') } // a clock turned back counts no day twice
        save.run = enterDay(day); this.keep(); this.descend(b) } }, { text: '돌아가기', id: 'back', quiet: true, do: () => this.deep() }] })
  },
  vow(chosen = [], again = false) {
    const { save, hud } = this
    hud.sheet({ solid: !this.stage, title: '어떤 맹세를 걸까요?', big: chosen.length ? `맹세 ${chosen.length}개를 걸었어요.` : '스스로 어렵게 만들어 보세요. 몇 개든 함께 걸 수 있어요.', keep: again,
      cards: Object.entries(VOWS).map(([id, v]) => ({ id: `vow-${id}`, sign: id === 'glass' ? 'broken' : id, on: chosen.includes(id), title: v.name + (chosen.includes(id) ? ' · 맹세함' : ''), text: v.text, do: () => { play('knot'); this.vow(chosen.includes(id) ? chosen.filter((c) => c !== id) : [...chosen, id], true) } })),
      buttons: [{ text: '들어가기', id: 'down', do: (b) => { save.run = enter(save.pets, Math.random, chosen); this.keep(); this.descend(b) } }, { text: '돌아가기', id: 'back', quiet: true, do: () => this.deep() }] })
  },
  // The end of the way. It is told again to whoever closed the page before the last word.
  ending(page = 0) {
    const { save, hud } = this, { run } = save, pet = Object.hasOwn(SPECIES, run.ending.species) ? run.ending : this.pet, first = save.ends === 1, on = () => { play('bond'); this.ending(page + 1) }
    const picture = this.stage ? undefined : this.portrait({ view: 'wide', pet, foe: shadowOf(pet) }, pet.name)
    if (first && page === 0) return hud.sheet({ solid: !this.stage, picture, title: '그림자가 흩어졌어요', big: `${pet.name}의 그림자는 내가 어느 쪽으로 피하는지, 어디를 보는지 다 알고 있었어요. 여기까지 오면서 내가 보여 준 그대로였어요.`, buttons: [{ text: '다음', id: 'on', do: on }] })
    if (first && page === 1) return hud.sheet({ solid: !this.stage, title: '문은 거울이었어요', big: '내 방 바닥의 소환진은 밖에서 누가 연 것이 아니었어요. 방 안에 있는 사람을 비추려고 열렸어요. 그래서 늘 하던 대로만 움직이는 사람은 지나갈 수 없었어요.', buttons: [{ text: '다음', id: 'on', do: on }] })
    const vows = run.vows?.length || 0
    hud.sheet({ solid: !this.stage, picture: first ? undefined : picture, title: first ? '길의 끝' : `${nth(save.ends)}로 그림자를 이겼어요`, big: vowed(run, 'alone') ? '혼자 힘으로 끝까지 왔어요.' : first ? `${withEnd(pet.name, '과', '와')} 함께 끝까지 왔어요.` : vows ? `맹세 ${vows}개를 걸고 끝까지 왔어요.` : `이번에는 ${withEnd(pet.name, '과', '와')} 함께였어요.`,
      facts: [['이긴 싸움', `${save.wins}번`], ['함께하는 펫', `${save.pets.length}마리`], ['허를 찌른 횟수', `${save.tally?.fooled || 0}번`], ['걸었던 맹세', vows ? run.vows.map((id) => VOWS[id].name).join(', ') : '없음']],
      text: [first ? '이제 맹세를 걸고 다시 들어올 수 있어요. 길이 열려서, 문지기들도 가끔 방으로 찾아와요.' : '', this.tidings()].filter(Boolean).join(' ') || undefined, small: first ? '여기까지 와 줘서 고마워요.' : undefined,
      buttons: [{ text: '계약하러 가기', id: 'on', do: () => { delete run.ending; this.keep(); this.deep() } }] })
  },
  // Kept at once: neither leaving the fight nor closing the page brings a lost heart back. One the pet won back
  // counts only when the fight is won, or leaving and coming back would fill them all.
  bleed() { const { run } = this.save, f = this.mode?.fight; if (this.purpose === 'deep' && run && f && !f.result) { run.now = Math.min(run.now, f.hearts); this.keep() } else if (this.purpose === 'deep' && run && f?.result === 'lost') { run.now = 0; this.keep() } },
  descend(button) { if (this.stage) this.find('deep'); else { this.purpose = 'deep'; this.begin(button, 'deep') } },
  gateOver(fight) {
    const { save, hud } = this, { run } = save
    this.state = 'sheet'
    hud.fight(false)
    if (fight.result === 'lost') {
      const done = passed(run), best = done > (save.deep || 0)
      save.deep = Math.max(save.deep || 0, done)
      delete save.run
      this.keep()
      const away = () => this.after()
      return hud.sheet({ title: done ? `${nth(done)} 문까지 갔어요` : '첫 문에서 돌아왔어요', big: (best && done ? '지금까지 가장 깊이 갔어요. ' : '') + advice(fight), text: this.tidings(), facts: [['가장 깊이 간 곳', save.deep ? `${nth(save.deep)} 문` : '아직 없어요'], ['피한 공격', `${fight.stats.dodged}번`], ...this.readings(this.last.mind)],
        buttons: [{ text: '다시 들어가기', id: 'again', do: () => this.deep() }, { text: '돌아가기', id: 'back', plain: true, do: away }] })
    }
    this.lessons([this.companion])
  },
  through(fight, run) {
    const { save } = this, { shadow } = run.foe
    if (shadow) { save.ends = (save.ends || 0) + 1; save.vowed = Math.max(save.vowed || 0, run.vows?.length || 0); const { species, variant, form, evolved, name } = this.pet; run.ending = { species, variant, form: form || null, ...(evolved && { evolved: 1 }), ...(this.pet.wears && { wears: this.pet.wears }), name } } else {
      save.met[fight.species] = true
      if (isKeeper(fight.species)) save.seen[metAs(run.foe)] = true
    }
    run.knows = { ...run.knows, ...fight.mind.lore } // the shadow at the end hears of it
    pass(run, fight.hearts, save.pets)
    save.deep = Math.max(save.deep || 0, passed(run))
    if (run.day && save.day?.of === run.day) save.day.best = Math.max(save.day.best || 0, passed(run))
    if (this.companion) { if (passed(run) % DEEP.lesson === 0) this.teach(this.pet, 1); else { this.pet.wins++; nearer(this.pet) } }
    this.fighter = this.companion
  },
  // One of those beaten since the last time comes along for certain.
  claim() {
    const { save, hud } = this, { run } = save, end = () => { run.claims--; this.keep(); this.deep() }
    hud.sheet({ solid: !this.stage, title: '누구와 계약할까요?', big: `문 ${DEEP.claim}개를 지났어요. 쓰러뜨린 몬스터 하나가 내 편이 돼요.`,
      cards: claimable(run).map((o, i) => ({ id: `claim${i}`, picture: this.stage ? null : this.portrait({ view: 'face', pet: o }, ''), title: calledIn(o) + (save.pets.some((p) => p.species === o.species && p.variant === o.variant && (p.form || null) === o.form) ? ' · 이미 있어요' : ''), text: o.form ? SPECIES[o.species].forms[o.form].text : TRICKS[nature(o).native].name + ': ' + about(nature(o).native, o.species),
        do: () => {
          const pet = { species: o.species, variant: o.variant, name: nature(o).name, met: Date.now(), tricks: [nature(o).native], wins: 0, mood: 0, born: save.level, ...(o.form && { form: o.form }) }
          this.teach(pet, 0, lessonsFor(save.level))
          save.pets.push(pet)
          run.claims--
          this.keep()
          play('bond')
          this.christen(pet, undefined, () => this.lessons([]))
        } })), buttons: [{ text: '아무도 데려가지 않기', id: 'none', quiet: true, do: end }] })
  },
  christen(pet, facts, next, title = '내 편이 됐어요. 이름을 지어 주세요') {
    let field
    navigator.storage?.persist?.().catch(() => {}) // asks the browser not to clear the pets away when it wants room
    const grade = gradeOf(pet.species), stars = this.last && facts ? 1 + (this.last.stats.hurt <= 1) + (this.last.time < 45) : 0
    this.hud.sheet({ solid: !this.stage, medal: title.startsWith('내 편') ? { src: faceOf({ ...pet, form: null }), text: `${grade.name} · ${natureOf(pet).name}`, colour: grade.colour, stars } : undefined, title, input: { label: '이름', value: pet.name, ref: (i) => { field = i } }, text: pet === this.pet || !this.asks(pet) ? undefined : `함께 가기로 하면 배울 것 ${1 + (pet.more || 0)}개를 골라요.`, facts, buttons: [{ text: '이 이름으로', id: 'named', do: () => { pet.name = field.value.trim() || pet.name; this.keep(); next() } }] })
  },

  // ---- the runes in the player's hand -----------------------------------------------
  runeButton(back) { return owned(this.save).length > 1 || carvable(this.save, 'spark') ? [{ text: `룬: ${called(this.save)}`, id: 'rune', quiet: true, do: () => this.runes(back) }] : [] },
  runes(back) {
    const { save } = this, now = held(save), mine = owned(save)
    this.hud.sheet({ solid: !this.stage, title: '어떤 룬을 들까요?', big: '싸우기 전에 언제든 바꿀 수 있어요. 상대와 펫에 따라 잘 맞는 룬이 달라요.',
      cards: mine.map((id) => ({ id: `rune-${id}`, sign: id, title: called(save, id) + (id === now ? ' · 지금 들고 있어요' : ''), text: `${SPELLS[id].how}. ${cutOf(save, id) ? CUTS[id][cutOf(save, id)].text : SPELLS[id].text}`,
        do: () => { save.spell = id; this.keep(); play('knot'); if (carvable(save, id)) this.carve(id, back); else back() } })),
      text: [mine.length < Object.keys(SPELLS).length ? '처음 만나는 종류의 몬스터를 이기면 새 룬을 얻어요.' : '', mine.some((id) => !carvable(save, id)) ? `한 룬으로 ${CUT.wins}번 이기면 그 룬에 새김을 넣을 수 있어요.` : ''].filter(Boolean).join(' ') || undefined,
      buttons: [{ text: '그대로 두기', id: 'back', plain: true, do: back }] })
  },
  // Two ways to carve a rune. Which one is worth more depends on what the pet has learned, so that is said.
  carve(id, back, fresh = false) {
    const { save, pet } = this, now = cutOf(save, id)
    this.hud.sheet({ solid: !this.stage, title: fresh ? `${SPELLS[id].name}에 새김을 넣을 수 있어요` : '어떤 새김을 넣을까요?', big: fresh ? `${withEnd(SPELLS[id].name, '으로', '로')} ${CUT.wins}번 이겼어요. 하나를 고르세요. 싸우기 전에 언제든 바꿀 수 있어요.` : '싸우기 전에 언제든 바꿀 수 있어요.',
      cards: Object.entries(CUTS[id]).map(([cut, c]) => {
        const good = suits(id, cut, pet).map((g) => (TRICKS[g] ? TRICKS[g].name : formOf(pet).name))
        return { id: `cut-${cut}`, sign: id, title: c.name + (cut === now ? ' · 지금 이거예요' : ''), text: c.text + (good.length ? ` ${pet.name}의 '${good.join("', '")}'${good.length > 1 || (good[0].charCodeAt(good[0].length - 1) - 44032) % 28 ? '과' : '와'} 잘 맞아요.` : ''), do: () => { save.cut = { ...save.cut, [id]: cut }; save.spell = id; this.keep(); play('knot'); back() } }
      }),
      buttons: [{ text: now || !fresh ? '그대로 두기' : '나중에 고르기', id: 'uncut', plain: true, do: back }] })
  },
  // Handed over once, after the first victory over a kind.
  handOver(next) {
    const { save } = this, id = due(save)
    const cut = !id && uncarved(save)
    if (cut) { save.seen[`cut-${cut}`] = true; this.keep(); play('bond'); return this.carve(cut, next, true) }
    if (!id && open(save) && !save.seen.deep) return this.welcome(next)
    if (!id) return next()
    save.seen[`rune-${id}`] = true
    this.keep()
    const from = SPECIES[Object.keys(GIVEN).find((s) => GIVEN[s] === id)].name
    play('bond')
    this.hud.sheet({ solid: !this.stage, title: `새 룬: ${SPELLS[id].name}`, big: `${withEnd(from, '을', '를')} 이기고 얻었어요. ${SPELLS[id].text}`, text: `룬은 내가 쏘는 마법이에요. 지금은 ${withEnd(SPELLS[held(save)].name, '을', '를')} 들고 있어요. 새 룬은 ${SPELLS[id].how}. 싸우기 전에 언제든 바꿀 수 있어요.`,
      buttons: [{ text: '이 룬을 들기', id: 'take', do: () => { save.spell = id; this.keep(); next() } }, { text: `${SPELLS[held(save)].name} 그대로 쓰기`, id: 'leaveit', plain: true, do: next }] })
  },

  // The phone's own AR never shows the page what the camera sees, so there is no picture to take there.
  get canPhoto() { return DESKTOP || !webxr },
  photo() {
    const { hud, pet } = this
    this.shutter = async (canvas, behind) => {
      if (this.state !== 'care') return
      const by = this.mode?.guest, guest = by?.seen && by.pet, picture = compose(canvas, guest ? `${withEnd(pet.name, '과', '와')} ${guest.name}` : pet.name, guest ? `${calledIn(pet)} · ${calledIn(guest)}` : calledIn(pet), behind) // read at once, before the next one is drawn
      hud.white(0.6)
      play('perfect')
      const blob = await picture.catch(() => null)
      if (this.state !== 'care' || !blob) return
      const url = URL.createObjectURL(blob), file = new File([blob], 'monster.jpg', { type: 'image/jpeg' }), done = (again) => { URL.revokeObjectURL(url); hud.sheet(null); if (again) this.mode?.smile?.() }
      hud.sheet({ photo: { url, alt: `방에 있는 ${guest ? `${withEnd(pet.name, '과', '와')} ${guest.name}` : pet.name}` }, small: '사진은 이 폰에만 있어요. 나누기를 눌러야 밖으로 나가요.',
        buttons: [canShare({ files: [file] }) ? { text: '나누거나 저장하기', id: 'share', do: () => share({ files: [file] }).catch(() => {}) } : { text: '저장하기', id: 'save', do: () => Object.assign(document.createElement('a'), { href: url, download: file.name }).click() },
          { text: '다시 찍기', id: 'retake', plain: true, do: () => done(true) }, { text: '돌아가기', id: 'back', quiet: true, do: () => done(false) }] })
    }
  },
  careOver() { this.evolving = false; this.setMode(null); this.after() },

  // ---- every frame ------------------------------------------------------------------
  frame(dt) {
    if (!this.stage || this.state === 'failed') return
    const whole = this.back ? 0 : dt // the time spent on another page is no stutter
    this.back = false
    dt = Math.min(dt, 0.1)
    const { body, stage, hud } = this
    this.stats.worst = Math.max(this.stats.worst || 0, this.stats.frames > 30 && !this.body.resting ? whole : 0) // the first pictures are always slow
    if (dt > 0) { this.stats.frames++; this.stats.time += dt; if (dt > 1 / 24) this.stats.slow++ }
    body.update(dt, stage.phone(), this.tracking === 'NORMAL')
    stage.follow(body)
    stage.dim(dt)
    this.effects.bright = stage.strength
    const d = stage.look()
    Object.assign(body.look, { x: d.x, y: d.y, z: d.z })
    body.roll = stage.roll()
    listen(body, d)
    const rush = this.state === 'fight' && !this.mode?.fight?.result
    score(rush ? (this.mode.beast?.shadow || isKeeper(this.mode.fight.species) ? 'dark' : 'fight') : 'calm', this.set.music ? (this.state === 'bond' || this.state === 'hunt' ? 0.15 : body.steady || !rush ? 0.8 : 0.25) : 0) // a heart is to be heard while one goes near
    hud.update(dt)
    if (this.waiting && dt > 0) { this.waiting = false; hud.waiting(false) } // the camera is back
    if (this.hold > 0 && !body.away && (this.hold -= dt) <= 0) body.wake()
    hud.lost(!this.paused && (body.away || (body.resting && !(this.hold > 0))) && ['fight', 'bond', 'care', 'hunt'].includes(this.state), body.resting && !body.away)
    if (this.scene) {
      const { at, next } = this.scene
      hud.arrow(stage.onScreen(at, 0.4))
      if ((this.scene.left -= dt) <= 0) { this.scene = null; hud.arrow(null); next() }
    }
    if (this.state === 'find') this.updateFind(dt)
    else if (this.mode) this.mode.update(dt)
    else this.effects.update(dt, null, body)
  },

  // One of the two pet buttons. A touch while everything rests only wakes the game.
  skill(name) {
    wakeSound()
    if (this.body.resting) return this.goOn()
    if (!this.body.steady || !this.mode?.fight) return
    if (!this.mode.fight[name]()) return play('empty')
    this.save.seen[name === 'petSlam' ? 'used-slam' : 'used-taunt'] = true
  },

  tap(e) {
    wakeSound()
    if (this.body.resting) { this.goOn(); if (this.state !== 'find') return }
    if (this.state === 'find') { if (this.finding > 0.4 && this.spot && !this.called) { this.called = 1e-6; if (!this.stage.queue.length) this.summon(); else { play('knot'); this.hud.buttons([]) } } } // not with the second half of a double tap
    else if (this.state === 'fight' || this.state === 'care') this.mode?.tap(e)
  },
}

game.save.pets.forEach(normal)
game.obey()
// Fetched while the first page is read, so that the tap leads straight into the room.
game.loading = Promise.all([loadSurfaces(), game.fetchSoon()])
// Safari opens its magnifier on a tap followed by a hold, which is how the lance is thrown. Only this stops it.
for (const touch of ['touchstart', 'touchend']) document.getElementById('view').addEventListener(touch, (e) => { if (e.cancelable) e.preventDefault() }, { passive: false })
document.getElementById('view').addEventListener('pointerdown', (e) => { if (e.button === 0) { if (e.isPrimary || game.finger == null) game.finger = e.pointerId; game.tap(e) } })
for (const end of ['pointerup', 'pointercancel']) document.getElementById('view').addEventListener(end, (e) => { if (e.pointerId !== game.finger) return; game.finger = null; if (end === 'pointerup') game.mode?.release?.(); else game.mode?.cancel?.() })
document.getElementById('pause').addEventListener('click', () => game.pause())
document.getElementById('taunt').addEventListener('pointerdown', () => game.skill('petTaunt'))
document.getElementById('slam').addEventListener('pointerdown', () => game.skill('petSlam'))
// A phone short of memory takes the drawing away from a page, mostly one it was called back to. The room's light and
// the camera's picture do not come back by themselves, so the page says so instead of standing there black.
document.getElementById('view').addEventListener('webglcontextlost', () => { if (game.state !== 'failed') game.fail(new Error('picture-lost')) })
// Whoever only watches the pet touches nothing for a while: the screen stays on. The app does this for itself.
// Safari may grant it only in answer to a touch, so every touch asks until it has been granted.
let lock = null
const awake = () => { if (!APP && game.stage && !document.hidden && game.state !== 'failed' && (!lock || lock.released)) navigator.wakeLock?.request('screen').then((l) => { lock = l }, () => {}) }
document.getElementById('view').addEventListener('pointerup', awake)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && outdated()) return location.reload() // played on in another window meanwhile
  awake()
  if (document.hidden) score('', 0) // no picture, no music
  game.back = true
  if (document.hidden || !game.stage || game.state === 'failed') { if (!document.hidden) wakeSound(); return }
  wakeSound()
  if (['fight', 'bond', 'care', 'hunt'].includes(game.state)) { game.hold = 0; game.body.rest() }
  // The camera may need a while to come back, or never does. The first new picture takes the note away again.
  const { frames } = game.stats
  clearTimeout(game.waking)
  game.waking = setTimeout(() => { if (!document.hidden && game.stats.frames === frames) { game.waiting = true; game.hud.waiting(true) } }, 4000)
})
trouble.tell = () => game.hud.call('저장하지 못했어요', '보관에서 글자로 남겨 두세요', 'warn', 4)
game.home()
window.__game = game // from here on it speaks for itself: see index.html
try { sessionStorage.removeItem('again') } catch { /* only a mark */ }
