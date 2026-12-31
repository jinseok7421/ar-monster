// The deep gates: one monster after another with the same hearts, and after every gate one gift out of three.
// The gifts last as long as the way down does. They are small rules that pile up with the runes, their carvings
// and what the pet has learned, so that every way down is put together differently.
import { KEEPERS, NEWCOMERS, ROUTE, SPECIES } from './species.js'
import { random } from './math.js'

export const GIFTS = {
  heart: { name: '굳센 마음', text: '하트가 한 칸 늘고, 하나 더 돌아와요.', most: 3 },
  rest: { name: '숨 고르기', text: '앞으로 문을 지날 때마다 하트가 하나 더 돌아와요.', most: 1 },
  well: { name: '깊은 샘', text: '마력이 두 칸 더 담겨요.', most: 2 },
  spring: { name: '빠른 샘', text: '마력이 3분의 1만큼 더 빨리 차요.', most: 2 },
  edge: { name: '밝은 눈', text: '약점을 맞히면 4분의 1만큼 더 아파요.', most: 3 },
  hammer: { name: '돌 깨는 빛', text: '내 마법탄이 갑옷을 한 배 반 빨리 깎아요.', most: 2 },
  ember: { name: '남은 불씨', text: '갑옷이 깨질 때마다 상대가 4초 동안 불타요.', most: 1 },
  fang: { name: '날 선 이빨', text: '펫이 한 배 반 세게 물어요.', most: 2 },
  haste: { name: '잰걸음', text: '펫의 기술이 4분의 1만큼 빨리 돌아와요.', most: 2 },
  still: { name: '멎은 숨', text: '아슬아슬하게 피하면 시간이 두 배 오래 느려지고, 강한 마법탄이 다섯 발로 늘어요.', most: 1 },
  spite: { name: '되갚기', text: '맞으면 마력이 가득 차고 다음 다섯 발이 강해져요.', most: 1 },
  warm: { name: '달아오름', text: '안 맞고 버틴 10초마다 마법탄이 10%씩 더 아파요. 50%까지 쌓이고, 맞으면 사라져요.', most: 1 },
}
export const DEEP = { from: 6, claim: 5, lesson: 3, hearts: 5, level: 2, power: 1.6, hard: 3, harder: 0.88, rush: 0.95, grown: 4, last: 10, wounds: 15 }
// What a player may take upon themselves before going down, once the end of the way has been seen. Any of them, together.
export const VOWS = {
  hurry: { name: '서두름', text: '몬스터가 덜 쉬고, 대부분의 예고도 짧아져요.' },
  glass: { name: '유리 심장', text: '하트 세 개로 시작해요.' },
  dry: { name: '마른 샘', text: '마력이 3분의 1만큼 느리게 차요.' },
  open: { name: '읽힌 마음', text: '몬스터가 버릇을 한 번 만에 알아채요.' },
  alone: { name: '홀로', text: '펫이 함께 싸우지 않아요.' },
  mute: { name: '말 없는 길', text: '무엇을 하라는 말이 화면에 나오지 않아요.' },
  few: { name: '좁은 축복', text: '축복을 셋이 아니라 둘 중에서 골라요.' },
}
export const vowed = (run, id) => !!run?.vows?.includes(id)
// Far down every blow costs two hearts, so that no way goes on for ever.
export const biteAt = (gate) => (gate > DEEP.wounds ? 2 : 1)

export const open = (save) => save.level >= DEEP.from && save.pets.length > 0
// How a fight at this gate is set: fiercer and fiercer, but shorter than one on the open road.
export const levelAt = (gate) => DEEP.level + gate
export const powerAt = (gate) => DEEP.power * DEEP.harder ** Math.max(0, gate - DEEP.hard)
export const rushAt = (gate) => Math.max(0.58, DEEP.rush ** Math.max(0, gate - DEEP.hard)) // warnings and pauses grow shorter

// Behind the tenth gate waits the shadow of the pet the player comes with.
export const shadowOf = (pet) => ({ species: pet.species, variant: pet.variant, form: pet.form || null, ...(pet.evolved && { evolved: 1 }), shadow: true })
export function drawFoe(run, pets, rand = Math.random) {
  if (run.gate === DEEP.last) return { species: 'bau', variant: 0, form: null, shadow: true }
  const last = run.beaten.findLast((b) => !b.shadow)?.species, grown = run.gate >= DEEP.grown && rand() < (run.gate >= 8 ? 0.7 : 0.4)
  const owned = (o) => pets.some((p) => p.species === o.species && p.variant === o.variant && (p.form || null) === o.form)
  const keeper = run.gate % DEEP.claim === 0 // every fifth is guarded
  const before = keeper && run.beaten.findLast((b) => KEEPERS.some(([s]) => s === b.species))?.species // the two keepers take turns
  const all = (keeper ? KEEPERS : [...ROUTE, ...NEWCOMERS]).filter(([species]) => species !== (keeper ? before : last)).flatMap(([species, variant]) => (grown ? Object.keys(SPECIES[species].forms) : [null]).map((form) => ({ species, variant, form })))
  // Each kind equally often, whatever is still missing four times as often.
  const weight = (o) => (owned(o) ? 1 : 4) / all.filter((q) => q.species === o.species).reduce((n, q) => n + (owned(q) ? 1 : 4), 0)
  let left = rand() * all.reduce((n, o) => n + weight(o), 0)
  return all.find((o) => (left -= weight(o)) < 0) || all.at(-1)
}
export function drawGifts(run, rand = Math.random) {
  const alone = vowed(run, 'alone') // nothing for a pet that does not come along
  const left = Object.keys(GIFTS).filter((id) => (run.gifts[id] || 0) < GIFTS[id].most && !(alone && (id === 'fang' || id === 'haste'))), out = []
  while (out.length < (vowed(run, 'few') ? 2 : 3) && left.length) out.push(left.splice(Math.floor(rand() * left.length), 1)[0])
  return out
}

export function enter(pets, rand = Math.random, vows = []) {
  const hearts = vows.includes('glass') ? 3 : DEEP.hearts, run = { gate: 1, now: hearts, max: hearts, gifts: {}, beaten: [], offered: null, claims: 0, ...(vows.length && { vows: [...vows] }) }
  run.foe = drawFoe(run, pets, rand)
  return run
}
// The gate has been passed with this many hearts left.
export function pass(run, hearts, pets, rand = Math.random) {
  if (run.day) { rand = chanceOf(run.day, run.gate); pets = [] } // the same for everyone who goes down that day
  run.beaten.push(run.foe)
  if (run.gate % DEEP.claim === 0) run.claims++
  run.now = Math.min(run.max, hearts + (run.gifts.rest || 0) + (run.gate % DEEP.claim ? 0 : 2)) // two come back at every fifth
  run.gate++
  run.foe = drawFoe(run, pets, rand)
  run.offered = drawGifts(run, rand)
  return run
}
export function take(run, id) {
  if (!run.offered?.includes(id)) return false
  run.gifts[id] = (run.gifts[id] || 0) + 1
  if (id === 'heart') { run.max++; run.now = Math.min(run.max, run.now + 2) }
  run.offered = null
  return true
}
// The way of the day: the same monsters, gifts and vows from morning to midnight.
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const chanceOf = (day, gate) => random([...day].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 1000003, 7) * 37 + gate * 7919)
export function vowsOf(day) {
  const rand = chanceOf(day, 0), left = Object.keys(VOWS), out = []
  while (out.length < 2) out.push(left.splice(Math.floor(rand() * left.length), 1)[0])
  return out
}
export const enterDay = (day) => Object.assign(enter([], chanceOf(day, 99), vowsOf(day)), { day })

// Those met since the last time one could be chosen, each once. Nobody signs with a shadow.
export const claimable = (run) => run.beaten.slice(-DEEP.claim).filter((o) => !o.shadow).filter((o, i, all) => all.findIndex((q) => q.species === o.species && q.variant === o.variant && q.form === o.form) === i)
export const passed = (run) => run.gate - 1

// A way down that was begun before there was a shadow, and stands at its gate.
export const mend = (run) => { if (run.gate === DEEP.last && !run.foe.shadow) run.foe = drawFoe(run, []); return run }

// Kept on this phone between two gates. Whatever does not fit is thrown away rather than played with.
export function sound(run) {
  const known = (o) => !!o && Object.hasOwn(SPECIES, o.species) && !!SPECIES[o.species].variants[o.variant] && (o.form === null || Object.hasOwn(SPECIES[o.species].forms, o.form))
  return !!run && Number.isInteger(run.gate) && run.gate > 0 && run.now > 0 && run.max >= run.now && run.max <= DEEP.hearts + GIFTS.heart.most && Array.isArray(run.beaten) && run.beaten.every(known) && known(run.foe)
    && !!run.gifts && Object.entries(run.gifts).every(([id, n]) => Object.hasOwn(GIFTS, id) && n >= 0 && n <= GIFTS[id].most) && (run.offered === null || (Array.isArray(run.offered) && run.offered.every((id) => Object.hasOwn(GIFTS, id)))) && run.claims >= 0
    && (run.vows === undefined || (Array.isArray(run.vows) && run.vows.every((id) => Object.hasOwn(VOWS, id)))) && (run.day === undefined || /^\d{4}-\d\d-\d\d$/.test(run.day)) && (run.knows === undefined || (!!run.knows && typeof run.knows === 'object'))
}
