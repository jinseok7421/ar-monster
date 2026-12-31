// The four who keep the corners of the sky. Nobody signs with them: whoever stands the test is acknowledged,
// and may carry what one of them lends into every fight outside the deep gates.
import { GIFTS } from './deep.js'
import { SPECIES } from './species.js'

export const KINGS = [
  { id: 'dongnyeok', from: 10, side: '동쪽', rush: 0.94, lends: 'edge', gift: '새벽을 가르는 칼' },
  { id: 'manyeok', from: 15, side: '남쪽', rush: 0.88, lends: 'spring', gift: '한낮을 담은 거울' },
  { id: 'haneuk', from: 20, side: '서쪽', rush: 0.82, lends: 'heart', gift: '별을 켜는 지팡이' },
  { id: 'nopnyeok', from: 25, side: '북쪽', rush: 0.76, lends: 'haste', gift: '긴 밤을 두른 망토' },
].filter(({ id }) => Object.hasOwn(SPECIES, id))
const SAYS = { heart: '하트가 한 칸 늘어요.' } // the others say the same as the gift of the deep gates
export const lent = (k) => SAYS[k.lends] || GIFTS[k.lends].text

export const passedKing = (save, id) => !!save.seen[`king-${id}`]
export const kingsOf = (save) => KINGS.filter((k) => passedKing(save, k.id))
// rush: how much shorter their warnings and pauses are.
// One after another: each from its own step on, and only once the one before has given way.
export const waiting = (save) => KINGS.find((k) => !passedKing(save, k.id))
export const openKing = (save, id) => { const i = KINGS.findIndex((k) => k.id === id); return i >= 0 && save.pets.length > 0 && (passedKing(save, id) || (save.level >= KINGS[i].from && KINGS.slice(0, i).every((k) => passedKing(save, k.id)))) }
export const heaven = (save) => KINGS.length > 0 && save.pets.length > 0 && save.level >= KINGS[0].from
export const kingLevel = (save, id) => Math.max(KINGS.find((k) => k.id === id).from, save.level)

export const acknowledge = (save, id) => { const first = !passedKing(save, id); save.seen[`king-${id}`] = true; if (first) save.boon = id; return first }
export const boon = (save) => kingsOf(save).find((k) => k.id === save.boon) || null
// What it does in a fight, in the words of the deep gates.
export const boonIn = (save, hearts) => { const b = boon(save); return b ? { gifts: { [b.lends]: 1 }, ...(b.lends === 'heart' && { hearts: { now: hearts + 1, max: hearts + 1 } }) } : null }
