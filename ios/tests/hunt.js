const wait = async (what, seconds = 60) => { for (let i = 0; i < seconds * 10; i++) { const v = what(); if (v) return v; await new Promise((ok) => setTimeout(ok, 100)) } throw new Error('waited in vain for ' + what) }
await wait(() => window.__game && document.querySelector('#hunt'))
await new Promise((ok) => setTimeout(ok, 1500))
const g = window.__game
document.querySelector('#hunt').click() // the main way: nothing is called, a trace is followed in the room
await wait(() => g.state === 'hunt')
webkit.messageHandlers.room.postMessage({ what: 'log', text: 'hunting' })
const { frames } = g.stats, t0 = performance.now()
await new Promise((ok) => setTimeout(ok, 9000))
if (g.state !== 'hunt') throw new Error('the hunt is over by itself: ' + g.state)
return JSON.stringify({ hunt: true, fps: (g.stats.frames - frames) / (performance.now() - t0) * 1000, step: g.mode.step, steady: g.body.steady })
