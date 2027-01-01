const wait = async (what, seconds = 60) => { for (let i = 0; i < seconds * 10; i++) { const v = what(); if (v) return v; await new Promise((ok) => setTimeout(ok, 100)) } throw new Error('waited in vain for ' + what) }
await wait(() => window.__game && document.querySelector('#go'))
await new Promise((ok) => setTimeout(ok, 9000)) // a picture of the first page is taken meanwhile
const g = window.__game
document.querySelector('#go').click()
await wait(() => g.state !== 'home' && g.state !== 'sheet' || document.querySelector('#alone'), 20) // a new player is asked who comes along
await new Promise((ok) => setTimeout(ok, 600))
document.querySelector('#alone')?.click()
await wait(() => g.state === 'find' && g.body.steady)
const height = g.body.y
await new Promise((ok) => setTimeout(ok, 1500))
g.tap({ clientX: innerWidth / 2, clientY: innerHeight / 2 })
await wait(() => g.state === 'fight')
webkit.messageHandlers.room.postMessage({ what: 'log', text: 'fighting' })
const { frames, time } = g.stats, t0 = performance.now()
await new Promise((ok) => setTimeout(ok, 12000))
const fps = (g.stats.frames - frames) / (performance.now() - t0) * 1000
g.save.pets.push({ species: 'bau', variant: 0, name: '맥북이', wins: 3, mood: 2, tricks: ['heat'], met: 1, born: 1 }); g.keep()
await new Promise((ok) => setTimeout(ok, 500))
return JSON.stringify({ height, fps, gl: g.stage.renderer.getContext().getParameter(7938), jumps: g.body.jumps, lost: g.body.lost, sound: navigator.audioSession?.type, agent: navigator.userAgent })
