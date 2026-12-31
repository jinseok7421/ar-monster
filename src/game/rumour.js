import { MIND } from './mind.js'
// Word of a good player goes round among the monsters. Whoever hears it comes prepared: it is a little quicker and knows
// already what the player did over and over in the fight before. Whoever is hit often, or loses, is soon left alone again.
export const RUMOUR = { from: 8, most: 3, clean: 1, rough: 3, rush: 0.08, tough: 0.15, keen: 2, chance: 0.05 } // from: stage. clean, rough: hits taken in a fight that was won. rush, tough: quicker and harder to bring down, for each degree; never as quick as the tenth gate, since people move about in a room. keen: from here on once is enough for it to learn. chance: more of it that the monster comes along
const HABIT = /^(side|look|near|break:[a-z]{1,12})$/

export const heard = (save) => (save.level >= RUMOUR.from && save.set?.pace !== 'easy' ? Math.min(RUMOUR.most, Math.max(0, Math.floor(save.heard?.n) || 0)) : 0)
// What the next one brings into the fight.
export const rumour = (save) => { const n = heard(save); return n ? { rush: 1 - RUMOUR.rush * n, tale: { ...save.heard.knows }, keen: n >= RUMOUR.keen, heard: n } : null }
// After a fight out in the room. lore: all it saw the player do, see mind.js.
export function spread(save, won, hurt, lore = {}) {
  if (save.level < RUMOUR.from || save.set?.pace === 'easy') return delete save.heard
  const n = heard(save), next = !won ? 0 : hurt <= RUMOUR.clean ? Math.min(RUMOUR.most, n + 1) : hurt >= RUMOUR.rough ? Math.max(0, n - 1) : n
  if (next) save.heard = { n: next, knows: { ...lore } }; else delete save.heard
}
// Out of a save that may hold anything.
export const cleanHeard = (raw) => { const n = Math.floor(Number(raw?.n)); return n >= 1 && n <= RUMOUR.most ? { n, knows: Object.fromEntries(Object.entries(Object(raw.knows)).filter(([h, k]) => HABIT.test(h) && Number.isFinite(k) && k && Math.abs(k) <= 9).slice(0, 12)) } : null }
// What they tell each other, in words: so that the player can do something else for once.
const ACTS = { charge: '돌진', sweep: '꼬리', rocks: '돌', flash: '빛', wave: '땅울림', hush: '숨기', mend: '웅크리기', blade: '칼바람', dive: '내리꽂기', swell: '물결', creep: '돌 되기', still: '금', storm: '벼락', trace: '빛 글자' }
// Only what the next one would act on.
export function told(save) {
  const n = heard(save)
  if (!n) return ''
  const k = Object.fromEntries(Object.entries(Object(save.heard.knows)).filter(([h, v]) => Object.hasOwn(MIND.need, h.split(':')[0]) && Math.abs(v) >= (n >= RUMOUR.keen ? 1 : MIND.need[h.split(':')[0]]))), stops = Object.keys(k).filter((h) => h.startsWith('break:') && Object.hasOwn(ACTS, h.slice(6))).map((h) => ACTS[h.slice(6)])
  return [k.side && `${k.side > 0 ? '오른쪽' : '왼쪽'}으로 피하기`, k.look && `${k.look > 0 ? '왼쪽' : '오른쪽'} 보기`, k.near && '벼락 때 발밑으로 가기', stops.length && `펫으로 끊기(${stops.slice(0, 3).join('·')})`].filter(Boolean).join(', ')
}
