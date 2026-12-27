// The writing of the old magic: signs of our own, drawn here, no font and no picture needed.
// White on a dark rim, so that a material can give the colour and it still reads on a bright floor.
import * as THREE from 'three'

// Strokes on a grid 2 wide and 4 high.
const SIGNS = [
  [[0, 0, 0, 4], [0, 0, 2, 1.4], [2, 1.4, 0, 2.6]], [[1, 0, 1, 4], [1, 0, 2, 1.2], [1, 4, 0, 2.8]], [[0, 0, 0, 4], [2, 0, 2, 4], [0, 1.2, 2, 2.8]],
  [[0, 4, 1, 0], [1, 0, 2, 4], [0.4, 2.6, 1.6, 2.6]], [[0, 0, 2, 2], [2, 2, 0, 4], [1, 1, 1, 3]], [[1, 0, 1, 4], [0, 0.8, 1, 1.8], [2, 0.8, 1, 1.8]],
  [[0, 0, 0, 4], [0, 2, 2, 0.4], [0, 2, 2, 3.6]], [[0, 0, 2, 0], [1, 0, 1, 4], [0, 4, 2, 4]], [[0, 1, 1, 0], [1, 0, 2, 1], [2, 1, 1, 2], [1, 2, 0, 1], [1, 2, 1, 4]],
  [[0, 0, 2, 4], [2, 0, 0, 4]], [[0, 0, 0, 4], [0, 4, 2, 2.8], [2, 2.8, 2, 0]], [[1, 0, 0, 1.6], [0, 1.6, 2, 2.4], [2, 2.4, 1, 4]],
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
// A row of signs that can be repeated sideways.
export const row = () => { const t = texture('row', 512, 64, (g) => { for (let i = 0; i < 12; i++) { g.save(); g.translate(21.3 + i * 42.66, 32); twice(g, 4, () => strokes(g, i * 7 + 2, 9)); g.restore() } }); t.wrapS = THREE.RepeatWrapping; return t }
