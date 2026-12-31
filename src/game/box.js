// Small things a pet brings: something from where its kind lives, laid at the player's feet when the two rest.
// It takes two fights won together for the next one, so nobody fills the box by going in and out.
import { tieOf } from './close.js'

export const PLACES = { wood: { name: '숲', colour: '#8fd17a' }, water: { name: '물가', colour: '#7fd0f0' }, sky: { name: '하늘', colour: '#c9b6ff' }, hill: { name: '산과 불', colour: '#ffab6b' } }
const HOMES = {
  wood: 'gru solbi irang neupi beodeul narae heukdan saessak danpung bangul sangun galgi kkaebi',
  water: 'neoul garam yeoul imu jagae ara bogeul bineul seoseul isul pureumi eoreum mireu gao godeu',
  sky: 'dalmu janbyeol eoseu maeji hanui munge haebi hanbyeol mongsil dalto bureum chorong cheongsa haegeum aginuri ari ure',
  hill: 'bau maru moru neoreok dume dodam moraemi bulti soebi gudeul byeoru geomeun igeul onsae bulssi haechi doran',
}
const HOME = Object.fromEntries(Object.entries(HOMES).flatMap(([place, list]) => list.split(' ').map((s) => [s, place])))
export const homeOf = (species) => HOME[species] || 'hill'

// rare: brought only by one that is as close as can be, see RARE.
export const GIFTS = {
  maple: { of: 'wood', name: '빨간 단풍잎', text: '가장 예쁘게 물든 잎을 골라 왔어요.' },
  cone: { of: 'wood', name: '솔방울', text: '비가 오려고 하면 입을 꼭 다물어요.' },
  clover: { of: 'wood', name: '네 잎 토끼풀', text: '풀밭을 한참 뒤졌나 봐요. 코에 흙이 묻었어요.' },
  cap: { of: 'wood', name: '점박이 버섯', text: '먹는 건 아니래요. 예뻐서 가져왔대요.' },
  amber: { of: 'wood', name: '햇살 든 송진', text: '아주 오래된 여름 오후가 안에 갇혀 있어요.', rare: true },
  flute: { of: 'wood', name: '나무 피리', text: '바람이 지나가면 저 혼자 소리를 내요.', rare: true },
  shell: { of: 'water', name: '부채 조개', text: '물결이 하루에 한 줄씩 그어 놓았대요.' },
  pebble: { of: 'water', name: '물결무늬 조약돌', text: '손에 쥐면 꼭 맞아요. 재 보고 고른 것 같아요.' },
  whelk: { of: 'water', name: '소라', text: '귀에 대면 먼바다가 말을 걸어요.' },
  glass: { of: 'water', name: '바다 유리', text: '날카롭던 조각이 파도에 닳아 순해졌어요.' },
  starfish: { of: 'water', name: '별 모양 돌', text: '불가사리가 놓고 간 자리에 있었대요.' },
  pearl: { of: 'water', name: '조개 속 진주', text: '아무에게도 말하지 않던 곳에서 가져왔어요.', rare: true },
  feather: { of: 'sky', name: '푸른 깃털', text: '떨어지는 것을 끝까지 따라가서 받았대요.' },
  cloud: { of: 'sky', name: '구름 조각', text: '무게가 하나도 없어요. 날아갈까 봐 살살 물고 왔어요.' },
  moon: { of: 'sky', name: '초승달 돌', text: '밤마다 아주 조금 밝아져요.' },
  bead: { of: 'sky', name: '노을 구슬', text: '돌려 보면 저녁 하늘이 천천히 지나가요.' },
  bell: { of: 'sky', name: '은방울', text: '흔들지 않아도 반가우면 울려요.', rare: true },
  meteor: { of: 'sky', name: '별똥별 조각', text: '소원은 벌써 빌었대요. 무엇인지는 안 알려 줘요.', rare: true },
  quartz: { of: 'hill', name: '수정 조각', text: '동굴에서 제일 맑은 것이었어요.' },
  cairn: { of: 'hill', name: '꼬마 돌탑', text: '무너뜨리지 않고 물고 온 것이 자랑이에요.' },
  coin: { of: 'hill', name: '옛날 엽전', text: '누가 언제 떨어뜨렸는지는 산만 알아요.' },
  coal: { of: 'hill', name: '잠든 불씨', text: '뜨겁지 않아요. 가만히 쥐고 있으면 따뜻해요.' },
  geode: { of: 'hill', name: '속이 빛나는 돌', text: '겉만 보고 버릴 뻔했대요.', rare: true },
  key: { of: 'hill', name: '금빛 열쇠', text: '맞는 자물쇠는 아직 못 찾았어요. 같이 찾재요.', rare: true },
}
const EVERY = 2, RARE = 3 // fights won between two of them; how close it has to be for the rare ones
export const brings = (pet) => tieOf(pet) >= 1 && pet.wins >= (pet.due || 0)
// What it brings now. Those not in the box yet come first, mostly; the rare ones are one in four.
export function choose(save, pet, chance = Math.random) {
  const of = Object.keys(GIFTS).filter((id) => GIFTS[id].of === homeOf(pet.species)), plain = of.filter((id) => !GIFTS[id].rare), rare = of.filter((id) => GIFTS[id].rare)
  const lacks = (list) => list.filter((id) => !save.box?.[id])
  let from = tieOf(pet) >= RARE && (chance() < 0.25 || (!lacks(plain).length && lacks(rare).length)) ? rare : plain
  if (lacks(from).length && chance() < 0.75) from = lacks(from)
  return from[Math.floor(chance() * from.length)]
}
// Kept at once, before the player has picked it up: nothing is lost if the page goes away. Returns whether it is the first of its kind.
export function put(save, pet, id, now = Date.now()) {
  const had = save.box?.[id]
  save.box = { ...save.box, [id]: { ...had, n: (had?.n || 0) + 1, by: had?.by ?? pet.name, on: had?.on ?? now } }
  pet.due = pet.wins + EVERY
  return !had
}
export const filled = (save) => Object.keys(save.box || {}).filter((id) => Object.hasOwn(GIFTS, id)).length
// A few of them may stand in the room while the two rest. at: metres from where the pet arrives, to its left and towards the player.
export const SHOWN = 5, FAR = 3
const SPOTS = [[-0.55, 0.05], [0.55, 0], [-0.32, -0.5], [0.36, -0.52], [0, -0.75]]
export const shown = (save) => Object.keys(GIFTS).filter((id) => save.box?.[id]?.at)
const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.2
export function takeOut(save, id) {
  const out = shown(save), one = save.box?.[id]
  if (!one || one.at || out.length >= SHOWN) return false
  for (const p of save.pets || []) if (p.wears === id) delete p.wears
  one.at = [...(SPOTS.find((p) => !out.some((q) => near(save.box[q].at, p))) || SPOTS[0])]
  return true
}
// Or one of them sits on a pet's head. Each is in one place only: in the box, in the room, or on one pet.
export const worn = (save) => Object.fromEntries(save.pets.filter((p) => p.wears).map((p) => [p.wears, p]))
export function wear(save, pet, id) {
  if (!save.box?.[id] || !Object.hasOwn(GIFTS, id)) return false
  for (const p of save.pets) if (p.wears === id) delete p.wears
  delete save.box[id].at
  pet.wears = id
  return true
}
// Out of a save that may hold anything.
export function cleanWorn(save) {
  const taken = new Set()
  for (const p of save.pets) if (p.wears !== undefined && (typeof p.wears !== 'string' || !Object.hasOwn(GIFTS, p.wears) || !save.box?.[p.wears] || save.box[p.wears].at || taken.has(p.wears))) delete p.wears; else if (p.wears) taken.add(p.wears)
  return save
}
export const putBack = (save, id) => { if (save.box?.[id]) delete save.box[id].at }
export const isSpot = (at) => at === undefined || (Array.isArray(at) && at.length === 2 && at.every((v) => typeof v === 'number' && Math.abs(v) <= FAR))
// Out of a save that may hold anything.
export const cleanBox = (raw) => Object.fromEntries(Object.keys(GIFTS).filter((id) => Object.hasOwn(Object(raw), id) && raw[id] && typeof raw[id] === 'object').map((id) => [id, { n: Math.min(99999, Math.max(1, Math.floor(Number(raw[id].n)) || 1)), by: String(raw[id].by ?? '').slice(0, 10), on: Math.min(1e14, Math.max(0, Math.floor(Number(raw[id].on)) || 0)), ...(raw[id].at && isSpot(raw[id].at) && { at: [...raw[id].at] }) }]))
