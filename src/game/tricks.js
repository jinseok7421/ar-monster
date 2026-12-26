// What a pet can learn. Each trick is one small rule; they are written so that one sets off another
// (a bite tears armour, broken armour makes shots strong, strong shots bring the pet back sooner).
export const TRICKS = {
  tear: { name: '뜯어내기', text: '물 때마다 갑옷이 5분의 1씩 뜯겨요.' },
  heat: { name: '달구기', text: '물고 난 2초 동안 내 총알이 1.4배 아파요.' },
  scent: { name: '냄새 맡기', text: '내가 약점을 세 번 맞힐 때마다 세 배로 세게 물어요.' },
  spark: { name: '불똥', text: '갑옷이 깨지면 총알이 가득 차고 다음 세 발이 강해져요.' },
  chase: { name: '되받아치기', text: '아슬아슬하게 피하면 바로 두 배로 세게 들이받아요.' },
  opening: { name: '틈 넓히기', text: '상대가 비틀거리는 시간이 1.5초 길어져요.' },
  rhythm: { name: '호흡 맞추기', text: '강한 총알이 맞을 때마다 펫의 기술이 2.5초 빨리 돌아와요.' },
  guard: { name: '막아서기', text: '시선 끌기가 준비돼 있으면 내가 맞을 공격을 대신 막아요.' },
}
export const SLOTS = 4 // a pet keeps this many; learning one more means letting one go

export function normal(pet) {
  pet.tricks = (pet.tricks || []).filter((t) => TRICKS[t]).slice(0, SLOTS)
  pet.wins ||= 0
  pet.mood ||= 0
  return pet
}

// What a pet brings into a fight. It grows with the fights won together, quickly at first.
export function strength(pet) {
  const grown = 1 - Math.exp(-(pet.wins || 0) / 5)
  return { nip: 2 + grown * 4, slam: 8 + grown * 16, tricks: [...(pet.tricks || [])], fresh: (pet.mood || 0) >= 3 }
}
export const bodySize = (pet) => 0.62 + 0.2 * (1 - Math.exp(-(pet.wins || 0) / 5))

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
