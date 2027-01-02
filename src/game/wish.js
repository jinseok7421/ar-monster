// What a pet would like to see or do next, so that there is a reason to take this one along and to follow that sign.
// One wish at a time; only how many have come true is kept (`pet.wish`), the rest follows from who it is.
import { STARTERS } from './species.js'
import { temperOf } from './temper.js'

const MEET = { // another temper to stand right beside
  sleepy: '자고 있는 몬스터를 바로 곁에서 보고 싶대요',
  lively: '뛰노는 몬스터를 코앞에서 보고 싶대요',
  shy: '겁 많은 몬스터 곁에 살며시 가 보고 싶대요',
  cuddly: '어리광쟁이 몬스터와 가까이 마주 앉고 싶대요',
  curious: '호기심 많은 몬스터가 다가오는 걸 보고 싶대요',
  proud: '당당한 몬스터와 눈을 맞추고 싶대요',
  singer: '노래하는 몬스터를 바로 곁에서 듣고 싶대요',
}
const DEEDS = [
  { id: 'food', text: '먹이를 나눠 주고 친구를 만들고 싶대요' },
  { id: 'strike', text: '숨결이 닿을 만큼 다가가 놀래 주고 싶대요' },
  { id: 'free', text: '곁까지 갔다가 그냥 보내 주고 싶대요' },
  { id: 'whole', text: '두 번까지만 맞고 이기는 걸 보고 싶대요' },
]
export const CLOSE = { lively: 0.75, curious: 0.8 } // right beside it, as far as these two ever let one; measured with players who know the way
const close = ({ near = 0, temper }) => near >= (CLOSE[temper] || 0.9)
const seed = ({ species, variant = 0 }) => [...species].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) + variant * 5

// The friend of the first day wants anybody, from right beside it. Else, and then on, each in an order of its own: by turns a temper unlike its own and something to do.
export function wishOf(pet) {
  const first = STARTERS.includes(pet.species) && pet.born === 1, n = (pet.wish || 0) - first, s = seed(pet), i = Math.floor(n / 2)
  if (n < 0) return { id: 'near', text: '몬스터 바로 곁까지 가 보고 싶대요' }
  if ((s + n) % 2) { const others = Object.keys(MEET).filter((t) => t !== temperOf(pet)), temper = others[(s + i) % others.length]; return { id: 'meet', temper, text: MEET[temper] } }
  return DEEDS[((s >> 1) + i) % DEEDS.length]
}
// deed: { near, temper, how: 'strike' | 'feed' | 'free' | 'friend' | 'won', hurt }
export function answers(wish, deed) {
  const { how } = deed
  switch (wish.id) {
    case 'near': return close(deed)
    case 'meet': return deed.temper === wish.temper && close(deed)
    case 'strike': return how === 'strike' && close(deed)
    case 'free': return how === 'free' && close(deed)
    case 'food': return how === 'friend'
    case 'whole': return how === 'won' && deed.hurt <= 2
  }
  return false
}
// As good as a fight won together towards its next shape; the two get closer, and the next gift comes sooner.
export function fulfil(pet) { pet.wish = (pet.wish || 0) + 1; pet.close = (pet.close || 0) + 2; if (pet.due) pet.due = Math.max(0, pet.due - 1) }
