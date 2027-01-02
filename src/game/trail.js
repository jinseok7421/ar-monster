// What the player has done so far. Every step is read off what is kept anyway, or off a few counts in `save.tally`;
// some of them bring another colour for the bolts.
import { collection } from './collection.js'
import { kingsOf, KINGS } from './kings.js'
import { owned } from './spells.js'
import { SPECIES } from './species.js'
import { tieOf } from './close.js'
import { filled } from './box.js'

const n = (save, k) => (save.tally?.[k] > 0 ? +save.tally[k] : 0)
export const STEPS = {
  bond: { name: '첫 계약', text: '몬스터와 계약하기', of: 1, now: (s) => s.pets.length - (s.seen?.friend ? 1 : 0) }, // the friend of the first day was given
  dodge: { name: '종이 한 장', text: '아슬아슬하게 피하기', of: 30, now: (s) => n(s, 'perfect') },
  crack: { name: '돌 깨는 손', text: '갑옷 깨뜨리기', of: 40, now: (s) => n(s, 'broken') },
  fool: { name: '허를 찌르다', text: '버릇을 읽은 몬스터 속이기', of: 10, now: (s) => n(s, 'fooled') },
  whole: { name: '옷깃 하나 못 스쳐', text: '3단계부터, 한 번도 안 맞고 이기기', of: 3, now: (s) => n(s, 'whole') },
  swift: { name: '눈 깜짝할 새', text: '3단계부터, 30초 안에 이기기', of: 3, now: (s) => n(s, 'swift') },
  runes: { name: '네 가지 룬', text: '룬을 모두 얻기', of: 4, now: (s) => owned(s).length },
  carve: { name: '새기는 손', text: '룬에 새김 넣기', of: 4, now: (s) => Object.keys(s.cut || {}).length },
  grow: { name: '함께 자라다', text: '펫을 키우기', of: 5, now: (s) => n(s, 'grown') },
  evolve: { name: '본모습', text: '펫을 진화시키기', of: 1, now: (s) => s.pets.filter((p) => p.evolved).length },
  herd: { name: '열 가지 본모습', text: '서로 다른 열 종류를 진화시키기', of: 10, now: (s) => new Set(s.pets.filter((p) => p.evolved).map((p) => p.species)).size },
  rest: { name: '느긋한 오후', text: '펫의 기분을 최고로 만들기', of: 5, now: (s) => n(s, 'care') },
  pal: { name: '단짝', text: '펫과 단짝이 되기', of: 1, now: (s) => s.pets.filter((p) => tieOf(p) >= 3).length },
  house: { name: '북적이는 집', text: '펫 셋과 한 식구가 되기', of: 3, now: (s) => s.pets.filter((p) => tieOf(p) >= 4).length },
  treats: { name: '입맛을 아는 사람', text: '열 종류가 가장 좋아하는 먹이 찾기', of: 10, now: (s) => Object.keys(s.seen || {}).filter((k) => k.startsWith('likes-')).length },
  gift: { name: '첫 선물', text: '펫이 가져온 선물 받기', of: 1, now: filled },
  chest: { name: '묵직한 상자', text: '서로 다른 선물 열두 가지 받기', of: 12, now: filled },
  treasure: { name: '보물 상자', text: '선물 스물네 가지를 모두 받기', of: 24, now: filled },
  kinds: { name: '다섯 갈래', text: '서로 다른 다섯 종류와 계약하기', of: 5, now: (s) => new Set(s.pets.map((p) => p.species)).size },
  half: { name: '반 권의 책', text: '몬스터 모으기', of: 24, now: (s) => book(s).count },
  book: { name: '두꺼운 책', text: '몬스터와 자란 모습을 48가지 모으기', of: 48, now: (s) => book(s).count },
  many: { name: '열다섯 갈래', text: '서로 다른 열다섯 종류와 계약하기', of: 15, now: (s) => kinds(s).length },
  crowd: { name: '서른 갈래', text: '서로 다른 서른 종류와 계약하기', of: 30, now: (s) => kinds(s).length },
  fifty: { name: '쉰 갈래', text: '서로 다른 쉰 종류와 계약하기', of: 50, now: (s) => kinds(s).length },
  hero: { name: '영웅을 만나다', text: '영웅 등급과 계약하기', of: 1, now: (s) => kinds(s).filter((k) => SPECIES[k].grade === 4).length },
  legend: { name: '전설을 만나다', text: '전설 등급과 계약하기', of: 1, now: (s) => kinds(s).filter((k) => SPECIES[k].grade === 5).length },
  near: { name: '숨죽인 걸음', text: '몬스터에게 바짝 다가가기', of: 20, now: (s) => n(s, 'near') },
  hearts: { name: '일곱 가지 마음', text: '성격이 다른 일곱 몬스터에게 모두 다가가기', of: 7, now: (s) => Object.keys(s.seen || {}).filter((k) => k.startsWith('near-')).length },
  wishes: { name: '소원 들어주는 사람', text: '펫의 소원 들어주기', of: 10, now: (s) => s.pets.reduce((n, p) => n + (p.wish || 0), 0) },
  gates: { name: '다섯째 문', text: '깊은 문 다섯을 지나기', of: 5, now: (s) => s.deep || 0 },
  end: { name: '거울 앞에서', text: '열째 문의 그림자를 이기기', of: 1, now: (s) => s.ends || 0 },
  far: { name: '너머', text: '깊은 문 열다섯을 지나기', of: 15, now: (s) => s.deep || 0 },
  sky: { name: '하늘이 알아본 사람', text: '하늘 문을 지키는 이에게 인정받기', of: 1, now: (s) => kingsOf(s).length },
  skies: { name: '네 하늘', text: '하늘 문 넷을 모두 지나기', of: 4, now: (s) => kingsOf(s).length },
  vow: { name: '맹세한 사람', text: '맹세를 걸고 그림자를 이기기', of: 1, now: (s) => s.vowed || 0 },
  vows: { name: '무거운 맹세', text: '맹세 넷을 한꺼번에 걸고 그림자를 이기기', of: 4, now: (s) => s.vowed || 0 },
  days: { name: '날마다', text: '오늘의 문에 들어간 날', of: 7, now: (s) => n(s, 'days') },
}
const kinds = (s) => [...new Set(s.pets.map((p) => p.species))]
const book = (s) => collection(s.pets, s.road ?? s.level - 1, s.met, s.seen)
export const trail = (save) => Object.entries(STEPS).filter(([id]) => (id !== 'sky' && id !== 'skies') || KINGS.length === 4).map(([id, { name, text, of, now }]) => ({ id, name, text, of, now: Math.min(of, now(save)) }))
export const reached = (save) => trail(save).filter((t) => t.now >= t.of)
// Those not told yet; the mark for having been told is kept with the other things seen.
export const news = (save) => reached(save).filter((t) => !save.seen[`step-${t.id}`])
export const told = (save, list) => { for (const { id } of list) save.seen[`step-${id}`] = true }

export const count = (save, what, by = 1) => { if (by > 0) save.tally = { ...save.tally, [what]: n(save, what) + by } }
export const TALLY = ['perfect', 'broken', 'fooled', 'whole', 'swift', 'grown', 'care', 'days', 'near']

// The colour of the bolts: the plain one and the strong one. `from`: steps it takes.
export const COLOURS = {
  violet: { name: '보랏빛', from: 0, plain: 0xc9a6ff, strong: 0x7fe9ff },
  frost: { name: '서릿빛', from: 3, plain: 0xa6d8ff, strong: 0xffffff },
  leaf: { name: '풀빛', from: 6, plain: 0xa8f59a, strong: 0xfff07a },
  dusk: { name: '노을빛', from: 9, plain: 0xff9d6b, strong: 0xff5c9a },
  gold: { name: '금빛', from: 12, plain: 0xffd36b, strong: 0xfff6d8 },
  night: { name: '밤빛', from: 15, plain: 0x6f7dff, strong: 0xff7bf2 },
}
export const colours = (save) => { const n = reached(save).length; return Object.keys(COLOURS).filter((id) => n >= COLOURS[id].from) }
export const colour = (save) => COLOURS[Object.hasOwn(COLOURS, save.colour) && colours(save).includes(save.colour) ? save.colour : 'violet']
