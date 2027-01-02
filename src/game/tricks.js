import { SPECIES } from './species.js'
import { canEvolve } from './evolved.js'

// What a pet can learn. Each trick is one small rule; they are written so that one sets off another
// (a bite tears armour, broken armour makes shots strong, strong shots bring the pet back sooner).
const SPENT = ' 마력이 줄지 않는 동안에는 [1] 기술만 그대로예요.' // or that time would never end
export const TRICKS = {
  tear: { name: '뜯어내기', text: '펫이 물 때마다 갑옷이 5분의 1씩 뜯겨요.' },
  heat: { name: '달구기', text: '펫이 물고 난 2초 동안 내 마법탄이 1.4배 아파요.' },
  scent: { name: '냄새 맡기', text: '내가 약점을 세 번 맞힐 때마다 펫이 세 배로 세게 물어요.' },
  spark: { name: '불똥', text: '갑옷이 깨지면 마력이 가득 차고 다음 세 발이 강해져요.' },
  chase: { name: '되받아치기', text: '아슬아슬하게 피하면 펫이 바로 [2] 기술을 두 배로 세게 써요.' },
  opening: { name: '틈 넓히기', text: '상대가 비틀거리는 시간이 1.5초 길어져요.' },
  rhythm: { name: '호흡 맞추기', text: '강한 마법탄이 맞을 때마다 펫의 기술이 2.5초 빨리 돌아와요.', more: { gru: SPENT, ure: SPENT } },
  guard: { name: '막아서기', text: '펫이 곁에 있고 [1] 기술이 준비돼 있으면 내가 맞을 공격을 대신 막아요.' },
}
// The two skills every pet of a kind has from the start, and the same words with their names in them.
// What the roar of an evolved one adds, by its first skill: name, what is called out, what it says about itself.
export const ROARS = {
  taunt: ['땅울림 포효', '갑옷 둘이 한꺼번에 터졌어요', '갑옷이 하나 더 터져요.'],
  blind: ['한밤의 포효', '상대가 나를 못 봐요', '5초 동안 상대가 나를 못 보고, 내 마법탄이 1.5배 아파요.'],
  veil: ['안개의 포효', '상대의 시간이 느려졌어요', '잠깐 동안 상대의 시간이 느려져요.'],
  petrify: ['바위의 포효', '오래 비틀거려요', '상대가 훨씬 오래 비틀거려요.'],
  surge: ['천둥의 포효', '마력이 줄지 않아요', '잠깐 동안 마력이 줄지 않고 더 빨리 쏠 수 있어요.'],
}
export const roarOf = (species) => { const [name, , text] = ROARS[SPECIES[species].skills[0][0]]; return [name, `두 기술을 7초 안에 이어서 쓰면 울부짖어요. 한 번 울부짖으면 20초쯤 숨을 골라요. 상대가 하던 것이 끊기고, 가장 약해진 갑옷이 터지고, 내 마력이 가득 차요. ${text}`] }
export const SKILLS = {
  taunt: '상대가 펫만 노려요. 그동안 마음 놓고 쏘세요. 땅울림과 물결만은 그래도 피해야 해요.',
  slam: '예고 중인 공격을 끊고 비틀거리게 해요.',
  blind: '하던 공격을 끊어요. 5초 동안 상대가 엉뚱한 곳을 노리고, 내 마법탄이 1.5배 아파요. 땅울림과 물결만은 그래도 피해야 해요.',
  veil: '5초 동안 상대의 시간이 느려져요. 천천히 보고 피하면서 쏘세요.',
  lift: '예고 중인 공격을 끊고 공중에 띄워요. 약점이 내 쪽으로 돌아와요.',
  petrify: '2.4초 동안 상대를 돌로 굳혀요. 굳은 갑옷은 내 마법탄에 두 배 반 잘 깨지고, 드러난 약점은 드러난 채로 멈춰요.',
  stomp: '예고 중인 공격을 끊고, 가장 성한 갑옷을 절반쯤 깨뜨려요.',
  surge: '마력이 가득 차고, 3.4초 동안 아무리 쏴도 줄지 않아요. 더 빨리 쏠 수도 있어요.',
  bolt: '벼락이 되어 상대를 뚫고 지나가요. 예고 중인 공격을 끊고, 5초 동안 상대의 준비가 느려져요.',
  ambush: '사라졌다가 뒤에서 물어요. 상대가 딴 데를 보거나 틈을 보이면 세 배로 아파요.',
}
// After some fights together a pet may grow in one of two ways, once.
export const come = (pet) => (pet.wins || 0) + (pet.wish || 0) // how far the two have come: fights won, and wishes that came true, see wish.js
export const winsToGrow = (pet) => pet.form ? 0 : Math.max(1 - pet.wins, Math.ceil(4 - come(pet) - (pet.born - 1) * 0.75), 0)
export const ripe = (pet) => !pet.form && winsToGrow(pet) === 0
// Later, once, its whole body changes: when the two have come a long way together. The player says when.
export const EVOLVE = { wins: 12, least: 3 }
export const winsToEvolve = (pet) => pet.evolved ? 0 : Math.max(EVOLVE.least - pet.wins, Math.ceil(EVOLVE.wins - come(pet) - (pet.born - 1) * 0.6), 0)
export const evolves = (pet) => !!pet.form && !pet.evolved && canEvolve(pet.species) && winsToEvolve(pet) === 0
export const formOf = (pet) => SPECIES[pet.species].forms[pet.form]
export const about = (trick, species) => (TRICKS[trick].text + (TRICKS[trick].more?.[species] || '')).replace(/\[(\d)\]/, (_, n) => `'${SPECIES[species].skills[n - 1][1]}'`)

export const SLOTS = 4 // a pet keeps this many; learning one more means letting one go

export function normal(pet) {
  pet.tricks = (pet.tricks || []).filter((t) => TRICKS[t]).slice(0, SLOTS)
  pet.wins ||= 0
  pet.mood ||= 0
  pet.born ||= 1 // the level it was won over at
  pet.close ??= Math.min(24, pet.wins) // see close.js; those from before it are no strangers
  pet.told ||= 0
  if (!Object.hasOwn(SPECIES[pet.species]?.forms || {}, pet.form)) delete pet.form
  if (pet.form && pet.evolved) pet.evolved = 1; else delete pet.evolved
  return pet
}

// What a pet brings into a fight. It grows with the fights won together, quickly at first. One won over late is
// nearly as far as the others already, so that changing partners is a choice and not a punishment.
const growth = (pet) => 1 - Math.exp(-((pet.wins || 0) + ((pet.born || 1) - 1) * 0.75) / 5)
export const lessonsFor = (level) => Math.min(3, 1 + Math.floor((level - 1) / 3))
export function strength(pet) {
  const grown = growth(pet)
  return { species: pet.species || 'bau', form: pet.form || null, evolved: !!pet.evolved, nip: 2 + grown * 4, slam: 8 + grown * 16, tricks: [...(pet.tricks || [])], fresh: (pet.mood || 0) >= 3 }
}
export const bodySize = (pet) => 0.62 + 0.2 * growth(pet) + (pet.form ? 0.07 : 0) + (pet.evolved ? 0.1 : 0)

// Three to choose from, never one it already knows.
export function offer(pet, rand = Math.random) {
  const left = Object.keys(TRICKS).filter((t) => !pet.tricks.includes(t))
  const out = []
  while (out.length < 3 && left.length) out.push(left.splice(Math.floor(rand() * left.length), 1)[0])
  return out
}

export function learn(pet, trick, instead = null) {
  if (instead) pet.tricks = pet.tricks.filter((t) => t !== instead)
  if (pet.tricks.length < SLOTS && !pet.tricks.includes(trick)) pet.tricks.push(trick)
}
