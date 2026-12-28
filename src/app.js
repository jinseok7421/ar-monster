// The iPhone app this page may be opened in (see ios/). There the phone's own AR finds the floor, the pets are
// kept in a file of the app, and what a page in Safari can do by itself is asked of the app.
const native = globalThis.__app, line = globalThis.webkit?.messageHandlers?.room

export const APP = !!(native && line)
export const kept = native?.save
export const tell = (what, more = {}) => line.postMessage({ what, ...more })
export const keep = (text, lost, well) => { tell('save', { text }).then((done) => (done === false ? lost() : well()), lost) }

export const copy = (text) => (APP ? tell('copy', { text }) : navigator.clipboard.writeText(text))
export const canShare = (what) => APP || (what.files ? !!navigator.canShare?.(what) : !!navigator.share)
export async function share({ text, files }) {
  if (!APP) return navigator.share(text ? { text } : { files })
  const jpeg = files && await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(files[0]) })
  if (!await tell('share', { ...(text && { text }), ...(jpeg && { jpeg }) })) throw new Error('not sent')
}
// Safari on an iPhone cannot make it tremble; the app can.
export function buzz(pattern) { if (APP) tell('buzz', { long: [].concat(pattern).reduce((a, b) => a + b) > 50 }).catch(() => {}); else navigator.vibrate?.(pattern) }
