// Whatever lights up the whole picture asks here first. Never more than two and a half times a second: more than three
// are dangerous to some people's eyes. What belongs to the same blow counts as one.
let at = -1e9
export function mayFlash(now = performance.now()) {
  if (now - at < 60) return true
  if (now - at < 400) return false
  at = now
  return true
}
