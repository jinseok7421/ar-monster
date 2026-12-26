// Korean particles that depend on whether a name ends in a consonant: with('바우','과','와') -> '바우와'
export function withEnd(name, closed, open) {
  const c = name.charCodeAt(name.length - 1) - 0xac00
  const shut = c >= 0 && c < 11172 ? c % 28 > 0 : /[1368lmnr]$/i.test(name)
  return name + (shut ? closed : open)
}
