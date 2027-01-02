// What the player has gathered: every kind, and every kind in each of its two grown shapes.
import { temperOf } from './temper.js'
import { canEvolve } from './evolved.js'
import { COMERS, GRADES, KEEPERS, NEWCOMERS, ROUTE, SPECIES, WILD } from './species.js'

const has = (pets, species, variant, form) => pets.some((p) => p.species === species && p.variant === variant && (form === undefined || p.form === form))

// `beaten`: the kinds that have been, if known. A save from before the third kind is past places it never saw.
// `seen`: which of the gatekeepers' kinds have been beaten, see `metAs`.
export const metAs = ({ species, variant }) => `met-${species}-${'abcdef'[variant]}`
// `road`: how many of the first ones, in their order, have been won over.
export function collection(pets, road, beaten = null, seen = null) {
  const first = ROUTE.length + KEEPERS.length
  const kinds = COMERS.map(([species, variant], i) => {
    const mine = has(pets, species, variant), deep = i >= ROUTE.length && i < first
    return {
      species, variant, deep, grade: SPECIES[species].grade, owned: mine, shape: pets.find((p) => p.species === species && p.variant === variant && p.form)?.form,
      met: mine || (deep ? !!seen?.[metAs({ species, variant })] : i >= first ? !!beaten?.[species] : i <= road && (!beaten || species === 'bau' || !!beaten[species] || pets.some((p) => p.species === species))),
      forms: Object.keys(SPECIES[species].forms).map((form) => ({ form, owned: has(pets, species, variant, form) })),
      last: canEvolve(species) ? pets.find((p) => p.species === species && p.variant === variant && p.evolved) || null : undefined, // the one that has evolved
    }
  })
  return { kinds, count: kinds.reduce((n, k) => n + k.owned + k.forms.filter((f) => f.owned).length + !!k.last, 0), all: kinds.reduce((n, k) => n + 1 + k.forms.length + (k.last !== undefined), 0) }
}

const pick = (all, weight, rand) => { let left = rand() * all.reduce((n, a) => n + weight(a), 0); return all.find((a) => (left -= weight(a)) < 0) || all.at(-1) }

// Who comes next, as { at: number in COMERS, form }. First the grade is drawn, then one of that grade, and whatever is still
// missing turns up more often. free: the end of the way has been seen, and the gatekeepers come up from there now and then.
// A second sign beside the next one, of another kind, so that there is something to choose.
export function drawOther(pets, level, next, rand = Math.random, row = 0, road = ROUTE.length, want = null) { // want: a temper the pet at one's side longs for; those of the road wait for their turn
  const kind = (at) => COMERS[at]?.[0], temper = (at) => temperOf({ species: kind(at) }), mine = (at) => pets.some((p) => p.species === kind(at))
  for (let i = 0; i < 60; i++) {
    const one = drawNext(pets, level, rand, false, ROUTE.length, row)
    if (kind(one.at) === kind(next) || (one.at < ROUTE.length && one.at >= road)) continue
    if (i < 45 && mine(next) && mine(one.at)) continue // one of the two is new, as long as there are any
    if (i < 40 && want && temper(next) !== want && temper(one.at) !== want) continue
    if (i < 30 && temper(one.at) === temper(next)) continue // and of another temper
    return one
  }
  return null
}
export function drawNext(pets, level, rand = Math.random, free = false, road = ROUTE.length, row = 0) { // row: how often in a row the player has come near; rarer ones get curious
  const shapes = (at, forms) => forms.map((form) => ({ at, form, weight: has(pets, ...COMERS[at], form || undefined) ? 1 : 6 }))
  if (free && rand() < WILD.keepers) return pick(KEEPERS.flatMap(([species], i) => shapes(ROUTE.length + i, [null, ...Object.keys(SPECIES[species].forms)])), (a) => a.weight, rand)
  const fromRoad = road < ROUTE.length && (road < WILD.alone || !NEWCOMERS.length || rand() >= WILD.between)
  if (fromRoad) return { at: road, form: null }
  const first = ROUTE.length + KEEPERS.length, may = COMERS.map(([species, variant], at) => ({ at, species, variant, grade: SPECIES[species].grade })).filter((o) => (o.at >= first || (o.at < ROUTE.length && road >= ROUTE.length)) && GRADES[o.grade].from <= level)
  const grade = pick(Object.keys(GRADES).filter((g) => may.some((o) => o.grade === +g)), (g) => GRADES[g].often * (1 + Math.min(8, row) * 0.12 * (g - 1)), rand)
  const kinds = [...new Set(may.filter((o) => o.grade === +grade).map((o) => o.species))]
  const species = pick(kinds, (s) => (pets.some((p) => p.species === s) ? 1 : 3) * (level < WILD.until && SPECIES[s].small ? WILD.small : 1), rand)
  const { at } = pick(may.filter((o) => o.species === species), (o) => (has(pets, o.species, o.variant) ? 1 : 3), rand), known = has(pets, ...COMERS[at])
  const grown = level === WILD.from || (level > WILD.from && rand() < (known ? WILD.share : WILD.share / 2)) // who is new comes as it is, mostly
  return grown ? pick(shapes(at, Object.keys(SPECIES[species].forms)), (a) => a.weight, rand) : { at, form: null }
}
