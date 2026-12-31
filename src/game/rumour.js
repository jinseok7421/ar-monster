// Word of a good player goes round among the monsters. Whoever hears it comes prepared: it is a little quicker and knows
// already what the player did over and over in the fight before. Whoever is hit often, or loses, is soon left alone again.
export const RUMOUR = { from: 8, most: 3, clean: 1, rough: 3, rush: 0.08, tough: 0.15, keen: 2, chance: 0.05 } // from: stage. clean, rough: hits taken in a fight that was won. rush, tough: quicker and harder to bring down, for each degree; never as quick as the tenth gate, since people move about in a room. keen: from here on once is enough for it to learn. chance: more of it that the monster comes along
const HABIT = /^(side|look|near|break:[a-z]{1,12})$/

export const heard = (save) => (save.level >= RUMOUR.from && save.set?.pace !== 'easy' ? Math.min(RUMOUR.most, Math.max(0, Math.floor(save.heard?.n) || 0)) : 0)
// What the next one brings into the fight.
export const rumour = (save) => { const n = heard(save); return n ? { rush: 1 - RUMOUR.rush * n, knows: { ...save.heard.knows }, keen: n >= RUMOUR.keen, heard: n } : null }
// After a fight out in the room. lore: all it saw the player do, see mind.js.
export function spread(save, won, hurt, lore = {}) {
  if (save.level < RUMOUR.from || save.set?.pace === 'easy') return delete save.heard
  const n = heard(save), next = !won ? 0 : hurt <= RUMOUR.clean ? Math.min(RUMOUR.most, n + 1) : hurt >= RUMOUR.rough ? Math.max(0, n - 1) : n
  if (next) save.heard = { n: next, knows: { ...lore } }; else delete save.heard
}
// Out of a save that may hold anything.
export const cleanHeard = (raw) => { const n = Math.floor(Number(raw?.n)); return n >= 1 && n <= RUMOUR.most ? { n, knows: Object.fromEntries(Object.entries(Object(raw.knows)).filter(([h, way]) => HABIT.test(h) && (way === 1 || way === -1)).slice(0, 12)) } : null }
