// What is kept between visits, on this phone only.
import { COMERS, OLD_ROUTE, ROUTE, SPECIES } from './game/species.js'
import { normal, TRICKS } from './game/tricks.js'
import { mend, sound } from './game/deep.js'
import { COLOURS, TALLY } from './game/trail.js'
import { CUTS, known, SPELLS } from './game/spells.js'
import { APP, keep, kept as filed } from './app.js'

const KEY = 'ar-monster', MARK = 'ARM1.'
const fresh = () => ({ version: 2, pets: [], active: 0, level: 1, failed: 0, fights: 0, wins: 0, seen: {}, met: {}, tries: 0, spell: 'spark' })

export function load() {
  try { const kept = JSON.parse((APP ? filed : localStorage.getItem(KEY)) || 'null'); if (kept?.run && !sound(kept.run)) delete kept.run; if (kept?.run) mend(kept.run); return kept ? upgrade({ ...fresh(), ...kept }) : fresh() } catch { return fresh() }
}
const place = ([species, variant]) => ROUTE.findIndex(([s, v]) => s === species && v === variant)
// Version 1 knew two kinds, and the order in which they come has changed. Whoever was already past the place
// where the third kind now stands meets it next.
export function upgrade(save) {
  if (save.version >= 2) return save
  save.version = 2
  if (OLD_ROUTE[save.next]) save.next = place(OLD_ROUTE[save.next])
  else { delete save.next; delete save.wild; if (save.level > 4) save.next = place(['neoul', 0]) }
  return save
}
// What the player has set on this phone. sound: 0 off, 1 low, 2 as made. calm: softer flashes. room: how much floor there is.
// music: 1 on. pace: how long the monsters give one to act.
export const SETTINGS = { sound: [2, 1, 0], music: [1, 0], calm: [false, true], room: ['wide', 'small'], pace: ['full', 'easy'] }
export const settings = (save, calm = false) => Object.fromEntries(Object.entries(SETTINGS).map(([k, known]) => [k, known.includes(save.set?.[k]) ? save.set[k] : k === 'calm' ? calm : known[0]]))
export function store(save) { if (APP) return keep(JSON.stringify(save)); try { localStorage.setItem(KEY, JSON.stringify(save)) } catch { /* private browsing: play on without saving */ } }

// Safari may delete what a page keeps when it is not opened for a week, and a copy on the home
// screen starts with nothing. So the pets can be written out as text and read back in.
export function pack(save) {
  const { last, light, set, run, safe, ...rest } = save // these are about this phone, not about the pets
  const bytes = new TextEncoder().encode(JSON.stringify(rest))
  return MARK + btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

// Whether there is something to lose that no kept text holds. `safe` is what there was when the text was last taken.
export const atRisk = ({ pets, level, safe }) => pets.length > 1 && (!safe || pets.length - safe.pets > 2 || level - safe.level > 3)
export const kept = (save) => { save.safe = { pets: save.pets.length, level: save.level } }

// What a pet may still choose to learn, as it was dealt.
function lessons(p) {
  const offered = [...new Set(Array.isArray(p.offered) ? p.offered : [])].filter((t) => typeof t === 'string' && Object.hasOwn(TRICKS, t) && !p.tricks?.includes?.(t)).slice(0, 3)
  return offered.length ? { offered, more: Math.min(9, Math.max(0, Math.floor(Number(p.more)) || 0)) } : {}
}
// Returns a save that is safe to play with, or null. The text comes from outside: nothing in it is trusted.
export function unpack(text) {
  let raw
  try {
    const code = String(text).replace(/\s+/g, '').match(/ARM1\.([\w-]+)/)?.[1]
    raw = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))))
  } catch { return null }
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.pets)) return null
  const whole = (v, low, high) => Math.min(high, Math.max(low, Math.floor(Number(v)) || low))
  const ticks = (o, known) => Object.fromEntries(Object.keys(Object(o)).filter(known).slice(0, 99).map((k) => [k, true]))
  const pets = raw.pets.slice(0, 200).filter((p) => p && Object.hasOwn(SPECIES, p.species) && SPECIES[p.species].variants[p.variant]).map((p) => normal({
    species: p.species, variant: Number(p.variant), name: String(p.name || '').slice(0, 10).trim() || SPECIES[p.species].variants[p.variant].name,
    met: whole(p.met, 0, 1e14), wins: whole(p.wins, 0, 9999), born: whole(p.born, 1, 999), mood: whole(p.mood, 0, 3), form: p.form, tricks: Array.isArray(p.tricks) ? [...new Set(p.tricks)] : [], ...lessons(p),
  }))
  const one = {}
  if (raw.deep > 0) one.deep = whole(raw.deep, 0, 999)
  if (raw.ends > 0) one.ends = whole(raw.ends, 0, 9999)
  if (raw.vowed > 0) one.vowed = whole(raw.vowed, 0, 99)
  if (/^\d{4}-\d\d-\d\d$/.test(raw.day?.of)) one.day = { of: raw.day.of, best: whole(raw.day.best, 0, 999) }
  if (typeof raw.colour === 'string' && Object.hasOwn(COLOURS, raw.colour)) one.colour = raw.colour
  if (raw.tally && typeof raw.tally === 'object') one.tally = Object.fromEntries(TALLY.filter((k) => raw.tally[k] > 0).map((k) => [k, whole(raw.tally[k], 0, 1e6)]))
  const each = (o, f) => Object.fromEntries(Object.keys(SPELLS).filter((id) => Object.hasOwn(Object(o), id)).map((id) => [id, f(o[id], id)]).filter(([, v]) => v !== null))
  if (raw.won && typeof raw.won === 'object') one.won = each(raw.won, (v) => whole(v, 0, 1e6))
  if (raw.cut && typeof raw.cut === 'object') one.cut = each(raw.cut, (v, id) => (typeof v === 'string' && Object.hasOwn(CUTS[id], v) ? v : null))
  if (raw.next !== undefined && Number.isInteger(raw.next) && raw.next >= 0) { one.next = raw.next; if (typeof raw.wild === 'string') one.wild = raw.wild }
  const save = upgrade({ ...fresh(), version: raw.version >= 2 ? 2 : 1, ...one, pets, active: whole(raw.active, 0, Math.max(0, pets.length - 1)), level: whole(raw.level, 1, 999), failed: whole(raw.failed, 0, 50),
    fights: whole(raw.fights, 0, 1e6), wins: whole(raw.wins, 0, 1e6), tries: whole(raw.tries, 0, 50), spell: known(raw.spell),
    seen: ticks(raw.seen, (k) => /^[a-z-]{1,20}$/.test(k)), met: ticks(raw.met, (k) => Object.hasOwn(SPECIES, k)) })
  // Who comes next must be someone who exists.
  if (save.next !== undefined && !COMERS[save.next]) { delete save.next; delete save.wild }
  if (save.wild !== undefined && !Object.hasOwn(SPECIES[COMERS[save.next]?.[0]]?.forms || {}, save.wild)) delete save.wild
  return save
}
