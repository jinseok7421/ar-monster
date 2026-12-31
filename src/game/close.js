// How close a pet and the player have become. It only ever grows: a little with every fight won together, and with every
// step its mood goes up while the two rest. The mood falls only with a fight, so nobody gets there by feeding all day.
// It never makes a fight easier by itself; what comes of it is to be seen in the room.
export const TIES = [
  { name: '서먹한 사이', from: 0 },
  { name: '아는 사이', from: 4, stunt: 'spin' },
  { name: '친구', from: 12, stunt: 'mirror' },
  { name: '단짝', from: 24, stunt: 'jump' },
  { name: '한 식구', from: 45, stunt: 'dance' },
]
export const STUNTS = {
  spin: { name: '빙글', text: '제자리에서 두 바퀴 돌아요.' },
  mirror: { name: '흉내', text: '내가 폰을 낮추고, 높이 들고, 기울이는 대로 따라 해요.' },
  jump: { name: '폴짝', text: '점점 더 높이 세 번 뛰어요.' },
  dance: { name: '춤', text: '노래를 부르며 춤을 춰요.' },
}
export const tieAt = (n) => TIES.findLastIndex((t) => n >= t.from)
export const tieOf = (pet) => tieAt(pet.close || 0)
export const nearer = (pet, by = 1) => { pet.close = (pet.close || 0) + by }
export const stunts = (pet) => TIES.slice(0, tieOf(pet) + 1).map((t) => t.stunt).filter(Boolean)
// Something has changed between the two that the player has not been shown yet; `told` is what was shown last.
export const untold = (pet) => tieOf(pet) > (pet.told || 0)
// Close ones are not all out of sorts after a fight.
export const moodAfter = (pet) => (tieOf(pet) >= 3 ? 1 : 0)

// One of three every kind likes best. Which one is for the player to find out.
export const TREATS = { peach: '복숭아', acorn: '도토리', candy: '별사탕' }
export const likes = (species) => Object.keys(TREATS)[[...species].reduce((n, c) => n * 7 + c.charCodeAt(0), 0) % 3]
export const knownTreat = (save, species) => (save.seen?.[`likes-${species}`] ? likes(species) : null)
