// What is kept between visits, on this phone only.
const KEY = 'ar-monster'
const fresh = () => ({ version: 1, pets: [], active: 0, level: 1, failed: 0, fights: 0, wins: 0, seen: {}, met: {}, tries: 0 })

export function load() {
  try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return fresh() }
}
export function store(save) { try { localStorage.setItem(KEY, JSON.stringify(save)) } catch { /* private browsing: play on without saving */ } }
