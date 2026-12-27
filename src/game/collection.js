// What the player has gathered: every kind, and every kind in each of its two grown shapes.
import { ROUTE, SPECIES, WILD } from './species.js'

const has = (pets, species, variant, form) => pets.some((p) => p.species === species && p.variant === variant && (form === undefined || p.form === form))

// `beaten`: the kinds that have been, if known. A save from before the third kind is past places it never saw.
export function collection(pets, level, beaten = null) {
  const kinds = ROUTE.map(([species, variant], i) => ({
    species, variant, owned: has(pets, species, variant), shape: pets.find((p) => p.species === species && p.variant === variant && p.form)?.form, met: (i < level && (!beaten || species === 'bau' || !!beaten[species] || pets.some((p) => p.species === species))) || has(pets, species, variant),
    forms: Object.keys(SPECIES[species].forms).map((form) => ({ form, owned: has(pets, species, variant, form) })),
  }))
  return { kinds, count: kinds.reduce((n, k) => n + k.owned + k.forms.filter((f) => f.owned).length, 0), all: kinds.reduce((n, k) => n + 1 + k.forms.length, 0) }
}

// Who comes once every kind has been met: what is still missing turns up three times as often.
export function drawNext(pets, level, rand = Math.random) {
  const grown = level === WILD.from || rand() < WILD.share
  const all = ROUTE.flatMap(([species, variant], at) => (grown ? Object.keys(SPECIES[species].forms) : [null]).map((form) => ({ at, form, weight: form && !has(pets, species, variant, form) ? 3 : 1 })))
  let left = rand() * all.reduce((n, a) => n + a.weight, 0)
  return all.find((a) => (left -= a.weight) < 0) || all.at(-1)
}
