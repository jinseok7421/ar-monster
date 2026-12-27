// What the player holds. The spark is the plain way; each rune asks for another way of standing, moving and waiting,
// not for more of the same. They may be changed freely before every fight.
export const SPELLS = {
  spark: { name: '불씨', how: '누를 때마다 쏴요', text: '빠르고 고르게 쏘는 기본 마법탄이에요. 어디서든 쓸 만해요.', cost: 1 },
  lance: { name: '꿰뚫는 창', how: '누르고 있다가 떼면 쏴요', text: '다 모인 창은 갑옷과 몸을 뚫고 뒤에 있는 약점까지 닿아요. 모으는 동안 약점이 비쳐 보여요.', cost: 3 },
  burst: { name: '흩어지는 불꽃', how: '가까이 다가가서 쏴요', text: '한 번에 다섯 갈래로 나가요. 한 걸음 앞에서는 아주 세고, 멀리서는 약해요. 다가갔다가 물러서세요.', cost: 2 },
  snare: { name: '매듭 덫', how: '바닥을 쏘면 덫이 놓여요', text: '몬스터가 지나갈 길에 놓으세요. 밟으면 터지고, 달려오던 것도 멈춰요. 몬스터를 바로 쏘면 조금 약해요.', cost: 1 },
}
// Each belongs to a kind that has been beaten. They are handed over one at a time, from the second victory on:
// the first one already brings a pet and its first lesson.
export const GIVEN = { bau: 'lance', gru: 'snare', neoul: 'burst' }
export const due = (save) => (save.wins >= 2 && Object.keys(GIVEN).filter((s) => save.met?.[s] || save.pets.some((p) => p.species === s)).map((s) => GIVEN[s]).find((id) => !save.seen[`rune-${id}`])) || null
export const owned = (save) => Object.keys(SPELLS).filter((id) => id === 'spark' || save.seen[`rune-${id}`])
export const held = (save) => (owned(save).includes(save.spell) ? save.spell : 'spark')
export const known = (spell) => (Object.hasOwn(SPELLS, spell) ? spell : 'spark')

export const LANCE = { gather: 1.15, core: 14, body: 7, plate: 12, tap: 0.6 } // seconds to gather; what a full one does; a short tap against a spark
export const BURST = { count: 5, spread: 0.085, near: 0.95, far: 1.9, close: 0.72, away: 0.16 } // each of them against a spark, up close and far away
export const SNARE = { cost: 2, most: 3, arms: 0.3, reach: 0.45, far: 3.4, damage: 24, poise: 38, lasts: 14, direct: 0.9 }

// The directions of a burst: one down the middle and a ring around it, the same every time, so that it can be learned.
export function fan(dir, { count, spread } = BURST) {
  const flat = Math.hypot(dir.x, dir.z) || 1e-6, side = { x: dir.z / flat, y: 0, z: -dir.x / flat }
  const up = { x: -dir.x * dir.y / flat, y: flat, z: -dir.z * dir.y / flat }
  return Array.from({ length: count }, (_, i) => {
    if (!i) return dir
    const a = (i / (count - 1)) * Math.PI * 2 + 0.4, u = Math.cos(a) * spread, v = Math.sin(a) * spread
    const d = { x: dir.x + side.x * u + up.x * v, y: dir.y + up.y * v, z: dir.z + side.z * u + up.z * v }, n = Math.hypot(d.x, d.y, d.z)
    return { x: d.x / n, y: d.y / n, z: d.z / n }
  })
}
export const fade = (distance, B = BURST) => B.close + (B.away - B.close) * Math.min(1, Math.max(0, (distance - B.near) / (B.far - B.near)))
