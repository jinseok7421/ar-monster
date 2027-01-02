// What is kept between visits, on this phone only.
import { COMERS, OLD_ROUTE, ROUTE, SPECIES } from './game/species.js'
import { normal, TRICKS } from './game/tricks.js'
import { mend, sound } from './game/deep.js'
import { COLOURS, TALLY } from './game/trail.js'
import { CUTS, known, SPELLS } from './game/spells.js'
import { cleanHeard } from './game/rumour.js'
import { cleanBox, cleanWorn, isSpot } from './game/box.js'
import { APP, keep, kept as filed } from './app.js'

const KEY = 'ar-monster', MARK = 'ARM1.'
const fresh = () => ({ version: 3, pets: [], active: 0, level: 1, road: 0, failed: 0, fights: 0, wins: 0, seen: {}, met: {}, tries: 0, spell: 'spark' })

export function load() {
  let text = null
  try {
    text = APP ? filed : localStorage.getItem(KEY)
    mine = text
    let save = JSON.parse(text || 'null')
    if (save === null) return fresh()
    if (!fits(save)) { setAside(text); const { set, run } = save; save = { ...clean(save) || fresh(), ...(set && typeof set === 'object' && { set }), ...(run && { run }) } }
    if (save.run && !sound(save.run)) delete save.run
    if (save.run) mend(save.run)
    return cleanWorn(upgrade({ ...fresh(), road: undefined, ...save }))
  } catch { setAside(text); return fresh() }
}
// A damaged save is not written over before a copy of it lies beside it.
function setAside(text) { if (text && !APP) try { localStorage.setItem(`${KEY}-damaged`, text) } catch { /* no room for it */ } }
// Whether everything the game leans on is there. What is not is put right by `clean`, which keeps every pet that can be kept.
function fits(save) {
  const count = (v, low = 0) => v === undefined || (Number.isInteger(v) && v >= low), box = (v) => v === undefined || (!!v && typeof v === 'object' && !Array.isArray(v)), sums = (v) => box(v) && Object.values(v || {}).every((n) => count(n))
  return box(save) && Array.isArray(save.pets) && save.pets.every((p) => p && Object.hasOwn(SPECIES, p.species) && !SPECIES[p.species].king && Object.hasOwn(SPECIES[p.species].variants, p.variant) && Number.isInteger(+p.variant) && typeof p.name === 'string' && ['wins', 'born', 'mood', 'met', 'more', 'evolved', 'close', 'told', 'due', 'wish'].every((k) => count(p[k]))
      && (p.form == null || Object.hasOwn(SPECIES[p.species].forms, p.form)) && [p.tricks, p.offered].every((l) => l == null || (Array.isArray(l) && l.every((t) => typeof t === 'string' && Object.hasOwn(TRICKS, t)))))
    && (save.pets.length ? !!save.pets[save.active === undefined ? 0 : save.active] : true) && count(save.level, 1) && ['road', 'failed', 'fights', 'wins', 'tries', 'deep', 'ends', 'vowed', 'next', 'light'].every((k) => count(save[k])) && ['seen', 'met', 'cut', 'set', 'last', 'safe', 'box'].every((k) => box(save[k])) && Object.values(save.box || {}).every((g) => !!g && box(g) && g.n > 0 && count(g.n, 1) && typeof g.by === 'string' && count(g.on) && g.on <= 1e14 && isSpot(g.at)) && sums(save.won) && sums(save.tally)
    && (save.pity === undefined || sums(save.pity)) && (save.hunt === undefined || (box(save.hunt) && count(save.hunt.row) && count(save.hunt.top) && count(save.hunt.fed))) && (save.side === undefined || (box(save.side) && Number.isInteger(save.side.at) && !!COMERS[save.side.at])) && (save.missed === undefined || typeof save.missed === 'string') && (save.next === undefined || !!COMERS[save.next] || !(save.version >= 2)) && (save.day === undefined || (typeof save.day?.of === 'string' && count(save.day.best)))
}
const place = ([species, variant]) => ROUTE.findIndex(([s, v]) => s === species && v === variant)
// Version 1 knew two kinds, and the order in which they come has changed. Whoever was already past the place
// where the third kind now stands meets it next.
export function upgrade(save) {
  if (save.version >= 2) return onTheRoad(save)
  if (OLD_ROUTE[save.next]) save.next = place(OLD_ROUTE[save.next])
  else { delete save.next; delete save.wild; if (save.level > 4) save.next = place(['neoul', 0]) }
  return onTheRoad(save)
}
// Up to version 2 the level said how far along the first ones the player was. Now others come in between.
function onTheRoad(save) {
  if (save.version !== 3 || !(save.road >= 0)) save.road = Math.min(ROUTE.length, save.level - 1)
  save.version = 3
  return save
}
// What the player has set on this phone. sound: 0 off, 1 low, 2 as made. calm: softer flashes. room: how much floor there is.
// music: 1 on. pace: how long the monsters give one to act.
export const SETTINGS = { sound: [2, 1, 0], music: [1, 0], calm: [false, true], room: ['wide', 'small', 'spot'], pace: ['full', 'easy'] }
export const settings = (save, calm = false) => Object.fromEntries(Object.entries(SETTINGS).map(([k, known]) => [k, known.includes(save.set?.[k]) ? save.set[k] : k === 'calm' ? calm : known[0]]))
// Two windows of the same page: one that was left behind must not write its old pets over the newer ones.
let mine = null, stale = false // what this window last read or wrote; whether another has written since
if (!APP) globalThis.addEventListener?.('storage', (e) => { if (e.key === KEY && e.newValue && e.newValue !== mine) stale = true })
export function outdated() { if (APP) return false; try { const now = localStorage.getItem(KEY); return !!now && now !== mine } catch { return false } }
// Nowhere to keep anything, or no room: play goes on, but the player is told, once.
export const trouble = { told: false, now: false, tell() { } } // told: that it failed was said; now: it still does
const lost = () => { trouble.now = true; if (!trouble.told) { trouble.told = true; trouble.tell() } }
export function store(save) {
  const text = JSON.stringify(save)
  if (APP) return keep(text, lost, () => { trouble.now = false })
  // Safari may bring word of this window's own last save late, after it was opened anew: only what lies there now tells.
  if (stale && outdated()) return location.reload()
  stale = false
  try { localStorage.setItem(KEY, text); mine = text; trouble.now = false } catch { lost() }
}

// Safari may delete what a page keeps when it is not opened for a week, and a copy on the home
// screen starts with nothing. So the pets can be written out as text and read back in.
export function pack(save) {
  const { last, light, set, run, safe, before, ...rest } = save // these are about this phone, not about the pets
  const bytes = new TextEncoder().encode(JSON.stringify(rest))
  let letters = '' // bit by bit: Safari takes only so many at once, and a long player has hundreds of pets
  for (let i = 0; i < bytes.length; i += 8192) letters += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return MARK + btoa(letters).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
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
  return clean(raw)
}
function clean(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.pets)) return null
  const whole = (v, low, high) => Math.min(high, Math.max(low, Math.floor(Number(v)) || low))
  const ticks = (o, known) => Object.fromEntries(Object.keys(Object(o)).filter(known).slice(0, 400).map((k) => [k, true]))
  const pets = raw.pets.slice(0, 5000).filter((p) => p && Object.hasOwn(SPECIES, p.species) && !SPECIES[p.species].king && Object.hasOwn(SPECIES[p.species].variants, p.variant) && Number.isInteger(+p.variant)).map((p) => normal({
    species: p.species, variant: Number(p.variant), name: String(p.name || '').slice(0, 10).trim() || SPECIES[p.species].variants[p.variant].name,
    met: whole(p.met, 0, 1e14), wins: whole(p.wins, 0, 9999), born: whole(p.born, 1, 999), mood: whole(p.mood, 0, 3), form: p.form, evolved: p.evolved, ...(p.close !== undefined && { close: whole(p.close, 0, 99999), told: whole(p.told, 0, 9) }), ...(typeof p.wears === 'string' && { wears: p.wears }), ...(p.due > 0 && { due: whole(p.due, 0, 99999) }), ...(p.wish > 0 && { wish: whole(p.wish, 0, 9999) }), tricks: Array.isArray(p.tricks) ? [...new Set(p.tricks)] : [], ...lessons(p),
  }))
  const one = {}
  if (raw.deep > 0) one.deep = whole(raw.deep, 0, 999)
  if (raw.hunt && typeof raw.hunt === 'object') one.hunt = { row: whole(raw.hunt.row, 0, 9999), top: whole(raw.hunt.top, 0, 9999), fed: whole(raw.hunt.fed, 0, 3) }
  if (Number.isInteger(raw.side?.at) && COMERS[raw.side.at]) one.side = { at: raw.side.at, form: Object.hasOwn(SPECIES[COMERS[raw.side.at][0]].forms, raw.side.form) ? raw.side.form : null }
  if (raw.pity && typeof raw.pity === 'object') one.pity = Object.fromEntries(Object.entries(raw.pity).filter(([k, n]) => /^[a-z]{1,20}-\d$/.test(k) && n > 0).slice(0, 200).map(([k, n]) => [k, whole(n, 0, 9)]))
  if (/^[a-z]{1,20}-\d$/.test(raw.missed)) one.missed = raw.missed
  if (raw.ends > 0) one.ends = whole(raw.ends, 0, 9999)
  if (raw.vowed > 0) one.vowed = whole(raw.vowed, 0, 99)
  if (/^\d{4}-\d\d-\d\d$/.test(raw.day?.of)) one.day = { of: raw.day.of, best: whole(raw.day.best, 0, 999), ...(/^\d{4}-\d\d-\d\d$/.test(raw.day.last) && { last: raw.day.last }) }
  if (typeof raw.boon === 'string' && /^[a-z]{1,20}$/.test(raw.boon)) one.boon = raw.boon // whether it may be carried is asked anew each time, see kings.js
  if (typeof raw.colour === 'string' && Object.hasOwn(COLOURS, raw.colour)) one.colour = raw.colour
  if (raw.tally && typeof raw.tally === 'object') one.tally = Object.fromEntries(TALLY.filter((k) => raw.tally[k] > 0).map((k) => [k, whole(raw.tally[k], 0, 1e6)]))
  const word = cleanHeard(raw.heard); if (word) one.heard = word
  if (raw.box && typeof raw.box === 'object') one.box = cleanBox(raw.box)
  const each = (o, f) => Object.fromEntries(Object.keys(SPELLS).filter((id) => Object.hasOwn(Object(o), id)).map((id) => [id, f(o[id], id)]).filter(([, v]) => v !== null))
  if (raw.won && typeof raw.won === 'object') one.won = each(raw.won, (v) => whole(v, 0, 1e6))
  if (raw.cut && typeof raw.cut === 'object') one.cut = each(raw.cut, (v, id) => (typeof v === 'string' && Object.hasOwn(CUTS[id], v) ? v : null))
  if (raw.next !== undefined && Number.isInteger(raw.next) && raw.next >= 0) { one.next = raw.next; if (typeof raw.wild === 'string') one.wild = raw.wild }
  const save = upgrade({ ...fresh(), version: raw.version >= 3 ? 3 : raw.version >= 2 ? 2 : 1, road: raw.version >= 3 ? whole(raw.road, 0, ROUTE.length) : undefined, ...one, pets, active: whole(raw.active, 0, Math.max(0, pets.length - 1)), level: whole(raw.level, 1, 999), failed: whole(raw.failed, 0, 50),
    fights: whole(raw.fights, 0, 1e6), wins: whole(raw.wins, 0, 1e6), tries: whole(raw.tries, 0, 50), spell: known(raw.spell),
    seen: ticks(raw.seen, (k) => /^[a-z-]{1,20}$/.test(k)), met: ticks(raw.met, (k) => Object.hasOwn(SPECIES, k)) })
  cleanWorn(save)
  // Who comes next must be someone who exists.
  if (save.next !== undefined && !COMERS[save.next]) { delete save.next; delete save.wild }
  if (save.wild !== undefined && !Object.hasOwn(SPECIES[COMERS[save.next]?.[0]]?.forms || {}, save.wild)) delete save.wild
  return save
}
