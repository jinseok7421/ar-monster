// The writing of the old magic: signs of our own, drawn here, no font and no picture needed.
// White on a dark rim, so that a material can give the colour and it still reads on a bright floor.
import * as THREE from 'three'

// Strokes on a grid 2 wide and 4 high. Made up for this game: no letters, and none of the historical runes, some of which
// (the lightning, the raised arms, the hooks, the diamond with legs) have been taken over as signs of hatred.
const SIGNS = [
  [[1, 0, 0, 1.6], [1, 0, 2, 1.6], [0, 1.6, 2, 1.6], [0.3, 2.8, 1.7, 2.8], [0.3, 3.8, 1.7, 3.8]], // a peak over two bars
  [[1, 0, 2, 1.2], [2, 1.2, 1, 2.4], [1, 2.4, 0, 1.2], [0, 1.2, 1, 0], [0, 3.5, 2, 3.5]], // a stone over the ground
  [[0, 0, 1, 1.4], [1, 1.4, 2, 0], [0, 2, 1, 3.4], [1, 3.4, 2, 2]], // twice down
  [[0, 0, 2, 0], [0, 0, 2, 4], [2, 0, 0, 4], [0, 4, 2, 4]], // an hourglass
  [[0, 0, 0, 4], [0, 0, 2, 0], [2, 0, 2, 2.6], [1, 1.4, 1, 4]], // a gate
  [[0, 4, 0, 2.6], [0, 2.6, 1, 2.6], [1, 2.6, 1, 1.2], [1, 1.2, 2, 1.2], [2, 1.2, 2, 0]], // steps
  [[0, 0, 2, 0], [0, 0, 0, 1.6], [1, 0, 1, 3], [2, 0, 2, 1.6], [0.3, 4, 1.7, 4]], // roots
  [[0, 0.4, 2, 0.4], [0, 0.4, 1, 2.4], [2, 0.4, 1, 2.4], [0, 4, 1, 3], [1, 3, 2, 4]], // a tooth over a hill
  [[0, 1.4, 2, 0], [0, 2.7, 2, 1.3], [0, 4, 2, 2.6]], // three claws
  [[0, 0, 2, 0], [2, 0, 2, 2], [2, 2, 0, 2], [0, 2, 0, 0], [1, 2, 1, 4]], // a window on a post
  [[1, 0, 0, 1], [0, 1, 0, 3], [0, 3, 1, 4], [1, 1.3, 2, 2], [2, 2, 1, 2.7]], // a moon and a thorn
  [[1, 0, 1, 1.4], [0, 1.4, 2, 1.4], [0, 1.4, 0, 3], [2, 1.4, 2, 3], [1, 2.6, 1, 4]], // a stag
]
const strokes = (g, sign, size) => { g.beginPath(); for (const [a, b, c, d] of SIGNS[sign % SIGNS.length]) { g.moveTo((a - 1) * size, (b - 2) * size); g.lineTo((c - 1) * size, (d - 2) * size) } g.stroke() }

// Everything is drawn twice: a wide dark line, then the light one on top.
function twice(g, width, draw) {
  g.lineCap = g.lineJoin = 'round'
  g.strokeStyle = 'rgba(8,4,14,.72)'; g.lineWidth = width * 2.6; draw()
  g.strokeStyle = '#fff'; g.lineWidth = width; draw()
}
const ring = (g, r) => { g.beginPath(); g.arc(0, 0, r, 0, 6.2832); g.stroke() }
const star = (g, r, points, skip, turn = 0) => { g.beginPath(); for (let i = 0; i <= points; i++) { const a = turn + (i * skip * 6.2832) / points; g[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, -Math.cos(a) * r) } g.closePath(); g.stroke() }
const around = (g, r, count, size, first = 0) => { for (let i = 0; i < count; i++) { g.save(); g.rotate((i * 6.2832) / count); g.translate(0, -r); strokes(g, first + i * 5, size); g.restore() } }

const made = {}
function texture(name, w, h, draw) {
  return (made[name] ||= (() => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'))
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
  })())
}

// The circle a monster is called through.
export const circle = () => texture('circle', 512, 512, (g) => {
  g.translate(256, 256)
  twice(g, 4.5, () => { ring(g, 246); ring(g, 196) })
  twice(g, 3, () => { ring(g, 150); star(g, 196, 7, 3); around(g, 221, 18, 7.4) })
})
// A wet footprint, toes up.
export const print = () => texture('print', 128, 128, (g) => {
  const pads = [[64, 84, 25, 21], [30, 50, 11, 15], [64, 32, 12, 17], [98, 50, 11, 15]]
  for (const [grow, paint] of [[7, 'rgba(8,4,14,.55)'], [0, '#fff']]) { g.fillStyle = paint; for (const [x, y, w, h] of pads) { g.beginPath(); g.ellipse(x, y, w + grow, h + grow, 0, 0, 6.2832); g.fill() } }
})
// What is left where something has flown low.
export const feather = () => texture('feather', 128, 128, (g) => {
  for (const [grow, paint] of [[6, 'rgba(8,4,14,.55)'], [0, '#fff']]) { g.fillStyle = g.strokeStyle = paint; g.lineCap = 'round'; g.lineWidth = 6 + grow; g.beginPath(); g.moveTo(64, 120); g.lineTo(64, 40); g.stroke(); g.beginPath(); g.ellipse(64, 50, 17 + grow / 2, 42 + grow / 2, 0, 0, 6.2832); g.fill() }
  g.strokeStyle = 'rgba(8,4,14,.5)'; g.lineWidth = 3; for (const y of [30, 46, 62]) { g.beginPath(); g.moveTo(64, y + 10); g.lineTo(80, y); g.moveTo(64, y + 10); g.lineTo(48, y); g.stroke() }
})
// The bare rim of one, to stand around a body.
export const rim = () => texture('rim', 512, 512, (g) => { g.translate(256, 256); twice(g, 5, () => { ring(g, 246); ring(g, 200) }); twice(g, 3.4, () => around(g, 223, 14, 7.6, 3)) })
// An eye that sees through somebody: the sign over a monster that has learned something.
export const eye = () => texture('eye', 256, 256, (g) => {
  g.translate(128, 128)
  twice(g, 4, () => { ring(g, 118); ring(g, 88) })
  twice(g, 3, () => around(g, 103, 12, 5))
  twice(g, 6, () => { g.beginPath(); g.moveTo(-64, 0); g.quadraticCurveTo(0, -58, 64, 0); g.quadraticCurveTo(0, 58, -64, 0); g.stroke() })
  g.fillStyle = 'rgba(8,4,14,.8)'; g.beginPath(); g.ellipse(0, 0, 20, 27, 0, 0, 6.2832); g.fill()
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 7, 23, 0, 0, 6.2832); g.fill()
})
// Signs cut into stone, a tile of them; light shines out where it is white.
export const carved = () => { const t = texture('carved', 512, 512, (g) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); g.lineCap = g.lineJoin = 'round'
  for (let i = 0; i < 9; i++) { g.save(); g.translate(85 + (i % 3) * 171, 85 + Math.floor(i / 3) * 171); g.rotate(((i * 37) % 11 - 5) * 0.05); g.strokeStyle = '#3a3a3a'; g.lineWidth = 17; strokes(g, i * 7 + 1, 24); g.strokeStyle = '#fff'; g.lineWidth = 7; strokes(g, i * 7 + 1, 24); g.restore() }
}); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; return t }
// A band of light with signs in it, for whatever runs along the floor.
export const band = () => { const t = texture('band', 1024, 64, (g) => {
  g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(0, 0, 1024, 64); g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 7); g.fillRect(0, 57, 1024, 7)
  for (let i = 0; i < 24; i++) { g.save(); g.translate(21.3 + i * 42.66, 32); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = 'rgba(8,4,14,.8)'; g.lineWidth = 11; strokes(g, i * 5 + 1, 8.6); g.strokeStyle = '#fff'; g.lineWidth = 4.5; strokes(g, i * 5 + 1, 8.6); g.restore() }
}); t.wrapS = THREE.RepeatWrapping; return t }
// The same writing for the pages, as pictures the style sheet can use.
export function forPages(style) { for (const [name, t] of [['--circle', circle()], ['--runes', row()]]) style.setProperty(name, `url(${t.image.toDataURL()})`) }
// A row of signs that can be repeated sideways.
export const row = () => { const t = texture('row', 512, 64, (g) => { for (let i = 0; i < 12; i++) { g.save(); g.translate(21.3 + i * 42.66, 32); twice(g, 4, () => strokes(g, i * 7 + 2, 9)); g.restore() } }); t.wrapS = THREE.RepeatWrapping; return t }
