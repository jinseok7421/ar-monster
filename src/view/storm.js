// What the horned keeper calls: the circle at its feet that the lightning spares, the lightning itself, and the sign
// of lights that has to be followed with the phone.
import * as THREE from 'three'


const WHITE = new THREE.Color(0xffffff)
let glowMap = null
function glow() {
  if (glowMap) return glowMap
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  for (const [at, a] of [[0, 1], [0.22, 0.95], [0.4, 0.4], [1, 0]]) r.addColorStop(at, `rgba(255,255,255,${a})`)
  g.fillStyle = r; g.fillRect(0, 0, 64, 64)
  return glowMap = new THREE.CanvasTexture(c)
}

let hoopMap = null
function hoop() {
  if (hoopMap) return hoopMap
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 58, 0, 6.2832); g.stroke()
  return hoopMap = new THREE.CanvasTexture(c)
}

// A ribbon along points, seen from every side: two that cross. `wide` at the start, thinner towards the end.
function ribbon(points, wide, thin = 0.35) {
  const position = [], index = []
  points.forEach((p, i) => {
    const w = wide * (1 - (1 - thin) * (i / (points.length - 1)))
    position.push(p.x - w, p.y, p.z, p.x + w, p.y, p.z, p.x, p.y, p.z - w, p.x, p.y, p.z + w)
    if (i) for (const k of [0, 2]) { const a = (i - 1) * 4 + k, b = i * 4 + k; index.push(a, a + 1, b, a + 1, b + 1, b) }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setIndex(index)
  return g
}
// From above down to the floor, never twice the same way.
function jagged(from, to, steps, wild) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const k = i / steps, off = i && i < steps ? wild * (1 - k * 0.6) : 0
    return { x: from.x + (to.x - from.x) * k + (Math.random() - 0.5) * off, y: from.y + (to.y - from.y) * k, z: from.z + (to.z - from.z) * k + (Math.random() - 0.5) * off }
  })
}

export class Storm {
  constructor(effects) {
    this.effects = effects
    this.group = effects.group
    this.colour = new THREE.Color(0xa98bff)
    this.time = 0
    this.bolts = []
    this.wait = 0
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { t: { value: 0 }, k: { value: 0 }, show: { value: 0 }, safe: { value: 0 }, edge: { value: 0.5 }, back: { value: 0 }, glow: { value: this.colour.clone() } },
      vertexShader: '#include <common>\n#include <clipping_planes_pars_vertex>\nvarying vec2 u; void main(){ u = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      // The struck part crackles more and more; the spared one is calm, with a clear border. `back`: the other way round.
      fragmentShader: `varying vec2 u; uniform float t, k, show, safe, edge, back; uniform vec3 glow;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main(){ float r = length(u); if (r > 1.) discard;
          float inside = step(r, edge), struck = back > .5 ? inside : 1. - inside, spared = back > .5 ? (1. - inside) * (1. - smoothstep(edge, edge + .3, r)) : inside;
          vec2 p = u * 9.; float vein = pow(1. - abs(2. * n(p + vec2(0., t * 1.3) + n(p * 1.7 - t) * 1.4) - 1.), 9. - 4. * k), flick = step(.55 - .3 * k, n(vec2(floor(t * 14.), 3.) + floor(p * .5)));
          float line = exp(-abs(r - edge) * 90.), wall = exp(-abs(r - edge) * 14.) * .4;
          float runner = (1. - smoothstep(.0, .02, abs(r - mix(back > .5 ? 0. : 1., edge, k)))) * .6; // closes in as the time runs out
          vec3 calm = vec3(.5, .92, 1.);
          vec3 c = mix(glow, vec3(1.), vein * .6) * struck + calm * spared;
          float a = struck * (vein * (.35 + .65 * flick) * (.35 + .65 * k) + .1 + .08 * k) * (1. - smoothstep(.82, 1., r)) + spared * (.1 + .16 * safe);
          c = mix(c, mix(vec3(1.), calm, safe), clamp(line + runner, 0., 1.)); a = max(a, max(line, max(wall, runner)));
          gl_FragColor = vec4(c, min(.95, a) * show); }`,
    }))
    this.floor.position.y = 0.013
    this.floor.visible = false
    this.group.add(this.floor)
    this.sign = null
  }

  // ---- the lightning ---------------------------------------------------------

  clouds({ x, z, safe, back = false }, colour) {
    const u = this.floor.material.uniforms, size = safe + 1.1
    this.floor.position.x = x; this.floor.position.z = z
    this.floor.scale.set(size, 1, size)
    u.edge.value = safe / size; u.back.value = back ? 1 : 0; u.k.value = 0; u.safe.value = 0; u.glow.value.copy(colour)
    this.floor.visible = true
  }

  bolt(from, to, colour, { wide = 0.016, wild = 0.34, life = 0.32, steps = 9 } = {}) {
    const points = jagged(from, to, steps, wild), make = (w, c, a) => { const m = new THREE.Mesh(ribbon(points, w), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: a, side: THREE.DoubleSide, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 5; this.group.add(m); return m }
    this.bolts.push({ parts: [[make(wide * 3.4, colour, 0.4), 0.4], [make(wide, colour.clone().lerp(WHITE, 0.8), 1), 1]], age: 0, life })
  }

  // Everywhere but in the circle; `back`: in the circle.
  thunder({ x, z, safe, back }, colour) {
    for (let i = 0; i < (back ? 5 : 9); i++) {
      const a = (i / (back ? 5 : 9)) * 6.283 + Math.random() * 0.4, r = back ? safe * (0.25 + Math.random() * 0.6) : safe + 0.18 + Math.random() * 0.75, to = { x: x + Math.sin(a) * r, y: 0.01, z: z + Math.cos(a) * r }
      this.bolt({ x: to.x + (Math.random() - 0.5) * 0.5, y: 2.7, z: to.z + (Math.random() - 0.5) * 0.5 }, to, colour, { life: 0.26 + Math.random() * 0.2 })
      this.effects.burst(to, { count: 7, colour, speed: 1.5, size: 0.035, life: 0.4 })
    }
  }

  // ---- the sign --------------------------------------------------------------

  showSign({ nodes, length }, colour) {
    this.dropSign()
    const sprite = (size, c) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: c, transparent: true, opacity: 0, depthTest: false, depthWrite: false })); s.renderOrder = 6; s.scale.setScalar(size); this.group.add(s); return s }
    const line = (a, b) => { const m = new THREE.Mesh(ribbon([a, b], 0.007, 1), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0, side: THREE.DoubleSide, depthTest: false, depthWrite: false })); m.renderOrder = 5; m.frustumCulled = false; this.group.add(m); return m }
    const ring = sprite(0.3, WHITE); ring.material.map = hoop()
    this.sign = { nodes, length, age: 0, colour: colour.clone(), ring, end: 0, spots: nodes.map((n) => { const s = sprite(0.2, colour), core = sprite(0.075, WHITE); s.position.copy(n); core.position.copy(n); return [s, core] }), lines: nodes.slice(1).map((n, i) => line(nodes[i], n)) }
  }
  dropSign() {
    const s = this.sign
    if (!s) return
    for (const o of [...s.spots.flat(), ...s.lines, s.ring]) { o.removeFromParent(); o.material.dispose(); if (!o.isSprite) o.geometry.dispose() }
    this.sign = null
  }
  // `won`: the whole sign flares up; otherwise what is left of it strikes.
  endSign(won, at) {
    const s = this.sign
    if (!s || s.end) return
    s.end = 0.0001; s.won = won
    for (const n of s.nodes) if (won) { this.effects.burst(n, { count: 12, colour: s.colour, speed: 1.6, size: 0.05, life: 0.5, fall: 0 }); if (at) this.bolt(n, at, s.colour, { wide: 0.009, wild: 0.18, steps: 6 }) } else if (!n.lit) { this.effects.burst(n, { count: 22, colour: s.colour, speed: 2.6, size: 0.055, life: 0.45, fall: 0 }) }
  }

  update(dt, fight, me) {
    this.time += dt
    const foe = fight?.foe, u = this.floor.material.uniforms, on = foe?.act === 'storm' && foe.phase !== 'open' && foe.phase !== 'notice' && !fight.result
    if (this.floor.visible) {
      u.t.value = this.time
      u.show.value += ((on ? 1 : 0) - u.show.value) * Math.min(1, dt * (on ? 9 : 7))
      if (on) {
        const well = (Math.hypot(me.x - foe.x, me.z - foe.z) <= foe.data.safe) === (foe.phase !== 'back')
        u.k.value = Math.min(1, foe.t / foe.length); u.safe.value += ((well ? 1 : 0) - u.safe.value) * Math.min(1, dt * 16)
        if (this.time > this.wait && fight.stone <= 0) { // the air is full of it: sparks leap over its horn
          this.wait = this.time + 0.22 - 0.14 * u.k.value
          const at = { x: foe.x + (Math.random() - 0.5) * 0.35, y: (fight.kind.tall || 1) + 0.12 + Math.random() * 0.2, z: foe.z + (Math.random() - 0.5) * 0.35 }
          this.bolt({ x: at.x + (Math.random() - 0.5) * 0.5, y: at.y + 0.35 + Math.random() * 0.4, z: at.z + (Math.random() - 0.5) * 0.4 }, at, u.glow.value, { wide: 0.006, wild: 0.16, life: 0.13, steps: 5 })
        }
      } else if (u.show.value < 0.02) this.floor.visible = false
    }
    this.bolts = this.bolts.filter((b) => {
      b.age += dt
      const k = b.age / b.life, flicker = k > 0.25 && k < 0.4 ? 0.35 : 1
      for (const [m, a] of b.parts) { m.material.opacity = a * Math.max(0, 1 - k * k) * flicker; if (k >= 1) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose() } }
      return k < 1
    })
    const s = this.sign
    if (!s) return
    s.age += dt
    const running = foe?.act === 'trace' && foe.phase !== 'open' && !fight.result
    if (!running && !s.end) s.end = 0.0001
    if (s.end && (s.end += dt) > 0.45) return this.dropSign()
    const fade = s.end ? Math.max(0, 1 - s.end / 0.45) : 1, next = foe?.phase === 'run' ? s.nodes.findIndex((n) => !n.lit) : -1
    s.spots.forEach(([halo, core], i) => {
      const n = s.nodes[i], born = Math.min(1, Math.max(0, (s.age - (i / s.nodes.length) * s.length * 0.8) * 7)), mine = i === next, beat = mine ? 1 + 0.18 * Math.sin(this.time * 11) : 1
      halo.material.opacity = born * fade * (n.lit ? 0.95 : mine ? 0.95 : 0.5); core.material.opacity = born * fade * (n.lit || mine ? 1 : 0.55)
      halo.scale.setScalar((n.lit ? 0.24 : mine ? 0.27 : 0.17) * beat * (s.end && s.won ? 1 + s.end * 4 : 1)); core.scale.setScalar(n.lit || mine ? 0.085 : 0.055)
    })
    s.lines.forEach((m, i) => { const lit = s.nodes[i].lit && s.nodes[i + 1].lit, born = Math.min(1, Math.max(0, (s.age - ((i + 1) / s.nodes.length) * s.length * 0.8) * 7)); m.material.opacity = born * fade * (lit ? 0.95 : 0.28) })
    s.ring.visible = next >= 0 && !s.end
    if (s.ring.visible) { // closes round the next light as the time runs out
      const n = s.nodes[next]
      s.ring.position.copy(n); s.ring.scale.setScalar(0.12 + 0.16 * Math.max(0, 1 - foe.t / foe.length)); s.ring.material.opacity = 0.9
    }
  }

  dispose() { this.dropSign(); for (const b of this.bolts) for (const [m] of b.parts) { m.geometry.dispose(); m.material.dispose() } this.bolts = []; this.floor.geometry.dispose(); this.floor.material.dispose() }
}
