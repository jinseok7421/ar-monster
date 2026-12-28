// What the player has gathered: every kind, and every kind in each of its two grown shapes.
import { KEEPERS, ROUTE, SPECIES, WILD } from './species.js'

const has = (pets, species, variant, form) => pets.some((p) => p.species === species && p.variant === variant && (form === undefined || p.form === form))

// `beaten`: the kinds that have been, if known. A save from before the third kind is past places it never saw.
// `seen`: which of the gatekeepers' kinds have been beaten, see `metAs`.
export const metAs = ({ species, variant }) => `met-${species}-${'abcdef'[variant]}`
export function collection(pets, level, beaten = null, seen = null) {
  const kinds = [...ROUTE, ...KEEPERS].map(([species, variant], i) => ({
    species, variant, deep: i >= ROUTE.length, owned: has(pets, species, variant), shape: pets.find((p) => p.species === species && p.variant === variant && p.form)?.form, met: (i >= ROUTE.length ? !!seen?.[metAs({ species, variant })] : i < level && (!beaten || species === 'bau' || !!beaten[species] || pets.some((p) => p.species === species))) || has(pets, species, variant),
    forms: Object.keys(SPECIES[species].forms).map((form) => ({ form, owned: has(pets, species, variant, form) })),
  }))
  return { kinds, count: kinds.reduce((n, k) => n + k.owned + k.forms.filter((f) => f.owned).length, 0), all: kinds.reduce((n, k) => n + 1 + k.forms.length, 0) }
}

// Who comes once every kind has been met: what is still missing turns up six times as often.
// free: the end of the way has been seen, and the gatekeepers come up from there now and then.
export function drawNext(pets, level, rand = Math.random, free = false) {
  if (free && rand() < WILD.keepers) {
    const all = KEEPERS.flatMap(([species, variant], i) => [null, ...Object.keys(SPECIES[species].forms)].map((form) => ({ at: ROUTE.length + i, form, weight: has(pets, species, variant, form || undefined) ? 1 : 6 })))
    let left = rand() * all.reduce((n, a) => n + a.weight, 0)
    return all.find((a) => (left -= a.weight) < 0) || all.at(-1)
  }
  const grown = level === WILD.from || rand() < WILD.share
  const all = ROUTE.flatMap(([species, variant], at) => (grown ? Object.keys(SPECIES[species].forms) : [null]).map((form) => ({ at, form, weight: form && !has(pets, species, variant, form) ? 6 : 1 })))
  let left = rand() * all.reduce((n, a) => n + a.weight, 0)
  return all.find((a) => (left -= a.weight) < 0) || all.at(-1)
}
