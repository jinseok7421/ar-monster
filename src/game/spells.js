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

// Whoever has won a few times with a rune may carve it, in one of two ways, and carve it anew before every fight.
// Each hands something on to the pet or takes something from it: `goes` names the tricks and ways of growing it plays into.
export const CUTS = {
  spark: {
    chain: { name: '잇는 불씨', text: '빗맞히지 않고 이어서 맞히면 다섯 발째마다 강한 마법탄이 나가요.', goes: ['rhythm', 'opening'] },
    call: { name: '부르는 불씨', text: '약점을 맞힐 때마다 펫이 더 빨리 물어요.', goes: ['tear', 'heat', 'spark'] },
  },
  lance: {
    brand: { name: '낙인 창', text: '창이 약점에 꽂히면, 곁을 따르던 펫이 그 자리를 바로 세게 물어요.', goes: ['heat', 'tear', 'spark'] },
    breath: { name: '찰나의 창', text: '아슬아슬하게 피하면 다음 창 세 번은 모으지 않아도 다 모여 있고, 마력도 안 들어요.', goes: ['chase', 'rhythm'] },
  },
  burst: {
    kindle: { name: '번지는 불꽃', text: '가까이서 세 갈래 이상 맞히면 불이 붙어요. 이어서 맞히면 계속 타요.', goes: ['ember', 'spark'] },
    shove: { name: '밀치는 불꽃', text: '가까이서 세 갈래 이상 맞힐 때마다 상대가 휘청거려요. 이어서 맞히면 비틀거려요.', goes: ['opening', 'thorn'] },
  },
  snare: {
    draw: { name: '끌려가는 덫', text: '펫이 기술을 쓰면 놓아 둔 덫 하나가 몬스터에게 미끄러져 가서 더 세게 터져요.', goes: ['chase', 'rhythm'] },
    tie: { name: '되감는 덫', text: '덫이 터지면 마력이 돌아오고 다음 다섯 발이 강해져요.', goes: ['rhythm', 'opening'] },
  },
}
export const CUT = { wins: 3, chain: 5, call: 1.2, brand: 1.4, breath: 3, close: 0.45, rays: 3, kindle: 0.7, shove: 34, draw: 5, pulled: 1.7, back: 4, strong: 5 }
export const skilled = (save, id) => save.won?.[id] ?? (id === 'spark' && !save.won ? save.wins : 0) // victories with this rune
export const carvable = (save, id) => owned(save).includes(id) && skilled(save, id) >= CUT.wins
export const cutOf = (save, id = held(save)) => (carvable(save, id) && Object.hasOwn(CUTS[id], save.cut?.[id]) ? save.cut[id] : null)
export const called = (save, id = held(save)) => { const cut = cutOf(save, id); return cut ? CUTS[id][cut].name : SPELLS[id].name }
export const wonWith = (save, id) => ({ ...(save.won || { spark: save.wins }), [id]: skilled(save, id) + 1 }) // before the victory itself is counted
export const uncarved = (save) => Object.keys(SPELLS).find((id) => carvable(save, id) && !save.seen[`cut-${id}`]) || null // the player has not been told yet
export const suits = (id, cut, pet) => (pet ? CUTS[id][cut].goes.filter((g) => pet.tricks?.includes(g) || pet.form === g) : [])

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
