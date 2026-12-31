// Things that appear and vanish: warnings on the floor, shots, sparks, flying stones.
import * as THREE from 'three'
import { RULES } from '../game/fight.js'
import { leaning, WAYS } from '../game/attacks.js'
import { angleTo, smooth } from '../game/math.js'
import { missileMaterial, missileShape, TRAIL } from './missiles.js'
import { giftShape } from './gifts.js'
import { glowTexture, rockShape, stoneMaterial, surfaces } from './beast.js'
import { band, circle, eye, rim } from './runes.js'
import { Storm } from './storm.js'
import { Heaven } from './heaven.js'
import { casts } from './shadow.js'

const MAX = 500

export class Effects {
  constructor(world) {
    this.world = world
    this.group = new THREE.Group()
    world.add(this.group)
    this.time = 0
    this.bright = 1 // light of the room
    this.makeSparks()
    this.makeLane()
    this.makeRift()
    this.makeTracers()
    this.makeSigns()
    this.makeWinds()
    this.storm = new Storm(this)
    this.heaven = new Heaven(world)
    this.rocks = new Map()
    this.debris = []
    this.rings = []
    this.rockGeometry = rockShape(0.1, 3, 0.9)
    this.holeTarget = 0
    this.spotGeometry = new THREE.RingGeometry(RULES.rockReach - 0.035, RULES.rockReach, 48)
  }

  // What needs the pictures of stone and broken floor, which may come after the camera has started.
  dress() {
    this.rockMaterial = stoneMaterial(0x77706a)
    // Never seen: with these the graphics chip is ready before the first throw, the first ring and the first wave (see Stage.ready).
    const flat = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false })
    for (const material of [this.rockMaterial, flat(null), flat(glowTexture())]) {
      const sample = new THREE.Mesh(this.rockGeometry, material)
      sample.visible = false
      this.group.add(sample)
    }
    const thrown = new THREE.Mesh(missileShape('snow'), missileMaterial())
    thrown.visible = false
    casts(thrown)
    this.group.add(thrown)
    this.hole = new THREE.Mesh(new THREE.CircleGeometry(surfaces.hole ? 0.8 : 0.62, 40), new THREE.MeshBasicMaterial({ map: surfaces.hole || holeTexture(), transparent: true, opacity: 0, depthWrite: false }))
    this.hole.rotation.x = -Math.PI / 2
    this.hole.position.y = 0.004
    this.group.add(this.hole)
  }

  // ---- things to give to a pet ----------------------------------------------
  makeFood(kind = 'peach') { // its own copies, for they are thrown away with it
    const m = new THREE.Mesh(missileShape(kind).clone(), missileMaterial().clone())
    casts(m)
    return m
  }

  makeGift(id) { const m = new THREE.Mesh(giftShape(id).clone(), missileMaterial().clone()); m.scale.setScalar(1.3); casts(m); return m }

  makeBall() {
    const c = document.createElement('canvas')
    c.width = 64; c.height = 32
    const g = c.getContext('2d')
    g.fillStyle = '#d8c9a8'; g.fillRect(0, 0, 64, 32)
    g.fillStyle = '#b0432a'; g.fillRect(0, 12, 64, 8)
    g.fillStyle = '#33291f'; for (let x = 0; x < 64; x += 4) g.fillRect(x, 10, 2, 1), g.fillRect(x + 1, 21, 2, 1)
    const map = new THREE.CanvasTexture(c)
    map.colorSpace = THREE.SRGBColorSpace
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 14), new THREE.MeshStandardMaterial({ map, roughness: 0.85 }))
    casts(m)
    return m
  }

  // ---- sparks and dust: one cloud of points ---------------------------------

  makeSparks() {
    const g = new THREE.BufferGeometry()
    this.dots = Array.from({ length: MAX }, () => ({ life: 0 }))
    for (const [name, n] of [['position', 3], ['colour', 3], ['look', 2]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(MAX * n), n).setUsage(THREE.DynamicDrawUsage))
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { map: { value: glowTexture() }, high: { value: 800 } },
      vertexShader: `attribute vec3 colour; attribute vec2 look; varying vec3 c; varying float a; uniform float high;
        void main(){ c = colour; a = look.y; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = look.x * high / max(.1, -p.z);
          vec4 q = projectionMatrix * vec4(p.xy, min(p.z + look.x, -.05), 1.); gl_Position.z = q.z / q.w * gl_Position.w; }`, // as deep as its near side, or the floor would cut it off in a straight line
      fragmentShader: `uniform sampler2D map; varying vec3 c; varying float a;
        void main(){ float k = texture2D(map, gl_PointCoord).a; gl_FragColor = vec4(c, a * k); if (gl_FragColor.a < .01) discard;
        #include <colorspace_fragment>
        }`,
    })
    this.cloud = new THREE.Points(g, m)
    this.cloud.frustumCulled = false
    this.cloud.renderOrder = 5
    // Sizes are in metres: turn them into pixels of whatever screen this is.
    this.cloud.onBeforeRender = (renderer, scene, camera) => { m.uniforms.high.value = camera.projectionMatrix.elements[5] * renderer.getContext().drawingBufferHeight * 0.6 }
    this.group.add(this.cloud)
    this.next = 0
  }

  burst(at, { count = 14, colour = 0xffc070, speed = 1.6, size = 0.05, life = 0.5, fall = 3, up = 0.6, spread = 0.03 } = {}) {
    const c = new THREE.Color(colour)
    for (let i = 0; i < count; i++) {
      const a = Math.random() * 6.283, h = Math.random() * 2 - 1, s = speed * (0.35 + Math.random() * 0.8), r = Math.sqrt(1 - h * h)
      this.dots[this.next] = {
        x: at.x + (Math.random() - 0.5) * spread, y: at.y + (Math.random() - 0.5) * spread, z: at.z + (Math.random() - 0.5) * spread,
        vx: Math.cos(a) * r * s, vy: h * s + up, vz: Math.sin(a) * r * s, fall, size: size * (0.6 + Math.random() * 0.8),
        life: life * (0.6 + Math.random() * 0.6), age: 0, r: c.r, g: c.g, b: c.b,
      }
      this.next = (this.next + 1) % MAX
    }
  }

  // Joy: bright bits of every colour go up like a fountain and drift down.
  cheer(at, own, count = 90) { for (const [colour, share] of [[own, 0.4], [0xffd76a, 0.25], [0xff8fb0, 0.2], [0x8fe3ff, 0.15]]) this.burst(at, { count: Math.round(count * share), colour, speed: 1.7, size: 0.05, life: 1.5, fall: 1.5, up: 1.5, spread: 0.12 }) }
  dust(at, count = 16, size = 0.22) { this.burst({ x: at.x, y: 0.06, z: at.z }, { count, colour: new THREE.Color(0xb3a48f).multiplyScalar(this.bright ** 1.5), speed: 0.9, size, life: 0.9, fall: 0.3, up: 0.35, spread: 0.4 }) }

  updateSparks(dt) {
    const g = this.cloud.geometry, p = g.attributes.position.array, c = g.attributes.colour.array, l = g.attributes.look.array
    for (let i = 0; i < MAX; i++) {
      const d = this.dots[i]
      if (d.life > 0 && (d.age += dt) < d.life) {
        d.vy -= d.fall * dt
        d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt
        if (d.y < 0.01) { d.y = 0.01; d.vy *= -0.3; d.vx *= 0.6; d.vz *= 0.6 }
        const k = 1 - d.age / d.life
        p[i * 3] = d.x; p[i * 3 + 1] = d.y; p[i * 3 + 2] = d.z
        c[i * 3] = d.r; c[i * 3 + 1] = d.g; c[i * 3 + 2] = d.b
        l[i * 2] = d.size * (1.3 - k * 0.3); l[i * 2 + 1] = Math.min(1, k * 1.6)
      } else { d.life = 0; l[i * 2 + 1] = 0; l[i * 2] = 0 }
    }
    for (const a of Object.values(g.attributes)) a.needsUpdate = true
  }

  // ---- charge: the path on the floor ----------------------------------------

  makeLane() {
    this.laneMaterial = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { t: { value: 0 }, span: { value: 1 }, show: { value: 0 }, near: { value: 0 }, safe: { value: 0 } },
      vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 u; uniform float t, span, show, near, safe;
        void main(){ float side = abs(u.x - .5) * 2.; float edge = smoothstep(.86, .93, side) * step(side, .99);
          float arrow = fract(u.y * span * 2.6 - side * .42 - t * 1.6); float mark = smoothstep(.5, .56, arrow) * (1. - smoothstep(.9, .98, arrow));
          float fill = (1. - smoothstep(near, near + .02, u.y));
          vec3 c = vec3(1., .2, .08);
          float a = edge * .95 + mark * .55 + .16 + fill * .28; a *= smoothstep(0., .05, u.y) * (1. - smoothstep(.93, 1., u.y));
          gl_FragColor = vec4(c, a * show * (1. - safe * .62)); }`,
    })
    this.lane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0, 0.5), this.laneMaterial)
    this.lane.position.y = 0.012
    this.lane.visible = false
    this.group.add(this.lane)
    // The same strip on fire, two of them: a second charge may follow at once.
    this.flames = [0, 1].map(() => {
      const material = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        uniforms: { t: { value: 0 }, span: { value: 1 }, heat: { value: 0 } },
        vertexShader: this.laneMaterial.vertexShader,
        fragmentShader: `varying vec2 u; uniform float t, span, heat;
          float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1., 0.), vec2(127.1, 311.7)), dot(i + vec2(0., 1.), vec2(127.1, 311.7)), dot(i + vec2(1., 1.), vec2(127.1, 311.7)))) * 43758.5); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
          void main(){ // scorched floor with glowing cracks, its rim eaten into by noise
            vec2 p = vec2(u.x * 4., u.y * span * 6.5);
            float rim = (1. - smoothstep(.62, 1.02, abs(u.x - .5) * 2. + (n(p * 1.7) - .5) * .55)) * smoothstep(0., .05, u.y) * (1. - smoothstep(.93, 1., u.y));
            float c = 1. - abs(2. * n(p * 1.3 + n(p * .8) * 1.6) - 1.), fine = 1. - abs(2. * n(p * 3.1 + 7.) - 1.);
            float vein = pow(c, 7.) + pow(fine, 9.) * .55, pulse = .65 + .35 * n(p * .9 + vec2(0., t * 1.7));
            float g = clamp(vein * pulse * (.35 + heat * 1.25), 0., 1.);
            vec3 colour = mix(vec3(.05, .035, .03), mix(vec3(.85, .16, .02), vec3(1., .66, .24), g * g), smoothstep(.06, .5, g));
            gl_FragColor = vec4(colour, rim * min(1., heat * 1.8) * mix(.62, .97, g)); }`,
      })
      const mesh = new THREE.Mesh(this.lane.geometry, material)
      mesh.visible = false
      this.group.add(mesh)
      return { mesh, material, fire: null }
    })
  }

  light(fire) {
    const f = this.flames.find((q) => !q.fire) || this.flames[0]
    f.fire = fire
    f.mesh.position.set(fire.from.x, 0.01, fire.from.z)
    f.mesh.rotation.y = fire.yaw
    f.mesh.scale.set(RULES.fire.width * 2.3, 1, fire.run)
    f.material.uniforms.span.value = fire.run
  }

  updateFlames(dt) {
    for (const f of this.flames) {
      const r = f.fire
      f.mesh.visible = !!r
      if (!r) continue
      const left = RULES.fire.length - r.t
      if (left <= 0) { f.fire = null; f.mesh.visible = false; continue }
      // Grows until it can hurt, so that the eye learns when to be gone.
      const heat = Math.min(1, 0.25 + (r.t / RULES.fire.wait) * 0.75) * Math.min(1, left / 0.6)
      f.material.uniforms.t.value = this.time
      f.material.uniforms.heat.value = heat
      if ((this.flick = (this.flick || 0) - dt) > 0) continue
      this.flick = 0.03
      const k = Math.random() * r.run, a = (Math.random() - 0.5) * RULES.fire.width * 1.6
      this.burst({ x: r.from.x + Math.sin(r.yaw) * k + Math.cos(r.yaw) * a, y: 0.03, z: r.from.z + Math.cos(r.yaw) * k - Math.sin(r.yaw) * a }, { count: 4, colour: Math.random() < 0.6 ? 0xff5a14 : 0xffa040, speed: 0.16, size: 0.02 + Math.random() * 0.07 * heat, life: 0.5, fall: -2.2, up: 0.6, spread: 0.035 })
    }
  }

  // A crack that runs from under its paws to the player's feet, with the width that is not safe on both sides of it.
  makeRift() {
    this.riftMaterial = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { t: { value: 0 }, span: { value: 1 }, k: { value: 0 }, show: { value: 0 }, safe: { value: 0 }, open: { value: 0 }, seed: { value: 0 }, glow: { value: new THREE.Color(0xff4a5c) } },
      vertexShader: this.laneMaterial.vertexShader,
      fragmentShader: `varying vec2 u; uniform float t, span, k, show, safe, open, seed; uniform vec3 glow;
        float h(float x){ return fract(sin(x * 91.7 + seed) * 43758.5); }
        float zig(float y, float n){ float i = floor(y * n), f = fract(y * n); return mix(h(i), h(i + 1.), f) - .5; }
        void main(){ float x = (u.x - .5) * 2., y = u.y * span;
          float mid = zig(y, 3.2) * .5 + zig(y, 9.) * .22, d = abs(x - mid), reach = (1. - smoothstep(k - .02, k + .01, u.y));
          float wide = .045 + .05 * h(floor(y * 7.)) + open * .3, gap = (1. - smoothstep(wide * .55, wide, d));
          float twig = (1. - smoothstep(.0, .035, abs(abs(x - mid) - fract(y * 2.3 + h(floor(y * 2.3)) ) * .7))) * step(.55, h(floor(y * 2.3) + 3.));
          float rim = exp(-max(0., d - wide) * 7.), edge = smoothstep(.9, .95, abs(x)) * step(abs(x), .995);
          vec3 c = mix(glow, vec3(.02, .01, .012), gap * (1. - open)); c = mix(c, vec3(1.), open * gap * .7);
          float a = max(gap, max(twig * .8, rim * .55)) * reach + edge * .8 + .13 * reach;
          a *= (1. - smoothstep(.96, 1., u.y));
          gl_FragColor = vec4(c, min(1., a) * show * (1. - safe * .5)); }`,
    })
    this.rift = new THREE.Mesh(this.lane.geometry, this.riftMaterial)
    this.rift.position.y = 0.011
    this.rift.visible = false
    this.group.add(this.rift)
  }
  showRift({ from, yaw, run }, colour) {
    const u = this.riftMaterial.uniforms
    this.rift.position.set(from.x, 0.011, from.z)
    this.rift.rotation.y = yaw
    this.rift.scale.set(WAYS.still.side * 2, 1, run)
    u.span.value = run; u.k.value = 0; u.open.value = 0; u.show.value = 0; u.safe.value = 0; u.seed.value = Math.random() * 50; u.glow.value.copy(colour)
    this.rift.visible = true
    this.riftOpen = false
  }
  openRift({ from, yaw, run }, colour) {
    this.riftOpen = true
    this.riftMaterial.uniforms.open.value = 1
    for (let i = 1; i <= 7; i++) { const k = (i / 7) * run; this.burst({ x: from.x + Math.sin(yaw) * k, y: 0.04, z: from.z + Math.cos(yaw) * k }, { count: 9, colour: i % 2 ? colour : 0xb8ab99, speed: 1.5, size: 0.045, life: 0.6, up: 1.4 }) }
  }
  updateRift(dt, fight, me) {
    if (!this.rift.visible) return
    const u = this.riftMaterial.uniforms, foe = fight?.foe, warn = foe?.act === 'still' && foe.phase === 'warn' && !fight.result
    if (warn) {
      u.k.value = Math.min(1, (foe.t / foe.length) * 1.7); u.show.value = Math.min(1, u.show.value + dt * 9)
      u.safe.value += ((foe.data.atMe && fight.offLane(me) > WAYS.still.side ? 1 : 0) - u.safe.value) * Math.min(1, dt * 18)
    } else { u.open.value = Math.max(0, u.open.value - dt * 2.4); u.safe.value = 0; u.show.value -= dt * (this.riftOpen ? 1.7 : 6); if (u.show.value <= 0) this.rift.visible = false }
  }

  showLane({ from, yaw, run }) {
    this.lane.position.set(from.x, 0.012, from.z)
    this.lane.rotation.y = yaw
    this.lane.scale.set(RULES.lane * 2, 1, run + 0.35)
    this.laneMaterial.uniforms.span.value = run + 0.35
    this.lane.visible = true
  }

  // ---- shots -----------------------------------------------------------------

  makeTracers() {
    this.tracers = Array.from({ length: 10 }, () => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.003, 1, 6, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xfff1c4, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }))
      m.frustumCulled = false
      this.group.add(m)
      return m
    })
    this.tracer = 0
    // A small circle opens where a bolt leaves the hand, and another where it strikes.
    this.seals = Array.from({ length: 6 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: rim(), transparent: true, opacity: 0, depthTest: false, depthWrite: false })); s.visible = false; s.renderOrder = 6; this.group.add(s); return s })
    this.sealNext = 0
  }
  seal(at, colour, from, to) {
    const s = this.seals[this.sealNext = (this.sealNext + 1) % this.seals.length]
    s.position.set(at.x, at.y, at.z); s.material.color.set(colour); s.material.opacity = 1; s.material.rotation = Math.random() * 6; s.visible = true
    s.from = from; s.to = to; s.age = 0
  }

  // The player's bolts; the colours are chosen in the pages, see trail.js.
  bolts = { plain: 0xc9a6ff, strong: 0x7fe9ff }
  shot(from, to, strong, wide = 1) {
    const m = this.tracers[this.tracer = (this.tracer + 1) % this.tracers.length]
    m.position.copy(from)
    m.lookAt(this.world.localToWorld(new THREE.Vector3(to.x, to.y, to.z)))
    const d = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z)
    m.scale.set((strong ? 2.4 : 1) * wide, (strong ? 2.4 : 1) * wide, d)
    const colour = strong ? this.bolts.strong : this.bolts.plain
    m.material.color.setHex(colour)
    m.material.opacity = 1
    const end = m.position.clone(), steps = strong ? 16 : 10
    for (let i = 1; i <= steps; i++) { const k = i / steps; this.burst({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, z: from.z + (to.z - from.z) * k }, { count: 1, colour, speed: 0.12, size: (strong ? 0.05 : 0.032) * (0.35 + k), life: 0.16 + k * 0.16, fall: 0, up: 0, spread: 0.015 }) }
    this.seal(end, colour, 0.05, strong ? 0.17 : 0.11)
    if (d < 6.5) this.seal(to, colour, 0.08, strong ? 0.46 : 0.26)
  }

  // ---- runes ------------------------------------------------------------------

  // While the lance gathers, the weak spot shines through the body.
  glimpse(at, k = 0, colour = 0xffffff) {
    const g = this.glimpsed ||= Object.assign(new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTexture(), transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })), { renderOrder: 9 })
    if (!g.parent) this.group.add(g)
    g.visible = !!at
    if (!at) return
    g.position.set(at.x, at.y, at.z); g.scale.setScalar(0.46 - 0.2 * k); g.material.rotation = k * 2.5
    g.material.color.set(colour).lerp(WHITE, 0.35); g.material.opacity = 0.25 + 0.65 * k
  }

  // A knot on the floor is a small circle with a thread of light over it, so that it can be seen from the side.
  updateSnares(list, dt) {
    const knots = this.knots ||= new Map()
    for (const s of list) {
      let v = knots.get(s)
      if (!v) {
        const sign = this.floorSign(circle(), 0.9), beam = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.8).translate(0, 0.4, 0), new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0x7dffb0, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }))
        sign.material.color.setHex(0x7dffb0); sign.position.x = s.x; sign.position.z = s.z; sign.visible = true; beam.position.set(s.x, 0, s.z); this.group.add(beam)
        knots.set(s, v = { sign, beam })
      }
      if (s.drawn) { v.sign.position.x = v.beam.position.x = s.x; v.sign.position.z = v.beam.position.z = s.z }
      v.sign.rotation.z += dt * (s.drawn ? 9 : 0.8); v.sign.scale.setScalar(Math.min(1, 0.3 + s.t * 2.5)); v.sign.material.opacity = Math.min(0.85, s.t * 2.5)
      v.beam.material.opacity = Math.min(0.5, s.t) * (0.8 + 0.2 * Math.sin(s.t * 5)); v.beam.rotation.y += dt * 0.7
    }
    for (const [s, v] of knots) if (!list.includes(s)) { for (const m of [v.sign, v.beam]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose() } knots.delete(s) }
  }

  // ---- stones ----------------------------------------------------------------

  updateRocks(list, dt) {
    const alive = new Set()
    for (const r of list) {
      alive.add(r.id)
      let v = this.rocks.get(r.id)
      if (r.wisp) { // a light that hangs in the air; the ring round it closes, and then it strikes
        if (!v) {
          const make = (map, colour) => new THREE.Sprite(new THREE.SpriteMaterial({ map, color: colour, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
          const mesh = new THREE.Group(), glow = make(glowTexture(), this.windColour || WHITE), core = make(glowTexture(), 0xffffff), aim = make(ringTexture(), 0xffd36b)
          glow.scale.setScalar(0.62); core.scale.setScalar(0.24); mesh.add(glow, core); aim.material.depthTest = false
          this.group.add(mesh, aim)
          v = { mesh, aim, parts: [glow, core], wisp: true, drip: 0 }
          this.rocks.set(r.id, v)
        }
        const k = Math.min(1, r.t / r.length), late = k > 0.62
        v.mesh.position.set(r.x, r.y + Math.sin(this.time * 2.6 + r.id) * 0.02, r.z)
        v.mesh.scale.setScalar(Math.min(1, r.t * 4) * (1 + 0.1 * Math.sin(this.time * (late ? 26 : 7))))
        v.aim.position.copy(v.mesh.position)
        v.aim.scale.setScalar(0.72 - k * 0.42)
        v.aim.material.color.setHex(late ? 0xff5a3c : 0xffd36b)
        if ((v.drip -= dt) <= 0) { v.drip = 0.07; this.burst(v.mesh.position, { count: 1, colour: this.windColour || 0xffffff, speed: 0.12, size: 0.05, life: 0.7, fall: -0.5, up: 0.4, spread: 0.06 }) }
        continue
      }
      if (!v) {
        const own = missileShape(this.thrown), mesh = new THREE.Mesh(own || this.rockGeometry, own ? missileMaterial() : this.rockMaterial)
        casts(mesh)
        if (this.thrown === 'ember' || this.thrown === 'sun') { const glow = new THREE.Sprite(this.halo ||= new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff8a2c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.setScalar(0.42); mesh.add(glow) }
        const aim = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTexture(), color: 0xffd36b, transparent: true, depthTest: false, depthWrite: false }))
        const spot = new THREE.Mesh(this.spotGeometry, new THREE.MeshBasicMaterial({ color: 0xff4a22, transparent: true, side: THREE.DoubleSide, depthWrite: false }))
        spot.rotation.x = -Math.PI / 2
        spot.position.set(r.to.x, 0.014, r.to.z)
        this.group.add(mesh, aim, spot)
        v = { mesh, aim, spot, trail: TRAIL[this.thrown], drip: 0 }
        this.rocks.set(r.id, v)
      }
      const k = Math.min(1, r.t / r.length)
      v.mesh.position.set(r.x, r.y, r.z)
      v.mesh.rotation.x += dt * 6; v.mesh.rotation.z += dt * 4
      v.aim.position.copy(v.mesh.position)
      v.aim.scale.setScalar(0.5 - k * 0.24)
      if (v.trail && dt > 0 && (v.drip -= dt) <= 0) { v.drip = 0.045; this.burst(v.mesh.position, { count: 1, colour: v.trail[0], speed: 0.15, size: 0.045, life: 0.55, fall: v.trail[1], up: 0.1, spread: 0.05 }) }
      v.spot.material.opacity = 0.35 + k * 0.6
    }
    for (const [id, v] of this.rocks) if (!alive.has(id)) { this.group.remove(v.mesh, v.aim); v.aim.material.dispose(); if (v.spot) { this.group.remove(v.spot); v.spot.material.dispose() } for (const p of v.parts || []) p.material.dispose(); this.rocks.delete(id) }
  }

  throwPieces(pieces, from) {
    for (const { at, geometry } of pieces) {
      const p = this.world.worldToLocal(at.clone())
      for (let i = 0; i < 3; i++) {
        const m = new THREE.Mesh(geometry.clone(), this.rockMaterial)
        m.scale.setScalar(0.35 + Math.random() * 0.35)
        m.position.copy(p)
        casts(m)
        this.group.add(m)
        const a = angleTo(from, p) + (Math.random() - 0.5) * 2.2, s = 0.6 + Math.random() * 1.2
        this.debris.push({ m, vx: Math.sin(a) * s, vy: 1.2 + Math.random() * 1.6, vz: Math.cos(a) * s, spin: 4 + Math.random() * 9, age: 0 })
      }
    }
  }

  // A widening ring on the floor.
  ring(at, colour = 0xffffff, size = 1.2, length = 0.6) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 56), new THREE.MeshBasicMaterial({ color: colour, transparent: true, side: THREE.DoubleSide, depthWrite: false }))
    m.rotation.x = -Math.PI / 2
    m.position.set(at.x, 0.016, at.z)
    this.group.add(m)
    this.rings.push({ m, size, length, age: 0 })
  }

  // A low wall of light running outwards along the floor, or at the height of the head. `wall`: where it turns back.
  wave({ x, z, speed, y = 0.07, wall = 0 }, colour) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.14, 72, 1, true), new THREE.MeshBasicMaterial({ map: this.waveMap ||= Object.assign(band().clone(), { needsUpdate: true }), color: new THREE.Color(colour).multiplyScalar(1.15), transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }))
    this.waveMap.repeat.x = 2
    m.position.set(x, y, z)
    this.group.add(m)
    this.rings.push({ m, speed, wall, length: wall ? (2 * wall) / speed : WAYS.wave.life, age: 0 })
    this.ring({ x, z }, colour, 0.9, 0.5)
  }

  // Whoever sent them has stopped: what is still running is only light, and goes out.
  calmRings() { for (const r of this.rings) if (r.speed) { r.wall = 0; r.length = Math.min(r.length, r.age + 0.35) } }

  // ---- what the monster has learned ------------------------------------------

  makeSigns() {
    const sprite = (map, order) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, opacity: 0, depthTest: false, depthWrite: false })); s.visible = false; s.renderOrder = order; this.group.add(s); return s }
    this.eye = sprite(eye(), 7) // opens over its head: it has seen through a habit
    this.ward = sprite(rim(), 4) // stands around it as long as nothing will stop it, half hidden by the body
    this.ward.material.depthTest = true
    this.under = this.floorSign(circle(), 0.75)
    this.eyeLeft = 0; this.eyeLength = 1; this.warded = false
  }
  // Something written on the floor.
  floorSign(map, radius) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthWrite: false }))
    m.position.y = 0.008; m.visible = false; this.group.add(m); return m
  }
  // The circle on the floor through which something comes or goes. `hold`: seconds it stays without being called again.
  gate(at, { colour = 0xffc46a, size = 1, strength = 1, hold = Infinity } = {}) {
    const g = (this.gateSign ||= Object.assign(this.floorSign(circle(), 1), { aim: {} }))
    g.position.x = at.x; g.position.z = at.z
    if (!g.visible) g.scale.setScalar(size * 0.6)
    g.aim = { strength, size, left: hold }
    g.material.color.set(colour).lerp(WHITE, 0.25)
  }
  clearGate() { if (this.gateSign) { this.gateSign.aim.left = 0; this.gateSign.material.opacity = 0; this.gateSign.visible = false } }
  updateGate(dt) {
    const g = this.gateSign
    if (!g) return
    g.aim.left -= dt
    const want = g.aim.left > 0 ? g.aim.strength : 0, m = g.material
    m.opacity += (want - m.opacity) * Math.min(1, dt * 6)
    g.visible = m.opacity > 0.02
    if (!g.visible) return
    g.scale.setScalar(g.scale.x + (g.aim.size - g.scale.x) * Math.min(1, dt * 5))
    g.rotation.y += dt * (0.25 + m.opacity * 0.9)
    if (want < 0.9 || (this.mote = (this.mote || 0) - dt) > 0) return
    this.mote = 0.035
    const a = Math.random() * 6.283, r = g.scale.x * (0.72 + Math.random() * 0.26)
    this.burst({ x: g.position.x + Math.sin(a) * r, y: 0.03, z: g.position.z + Math.cos(a) * r }, { count: 1, colour: m.color, speed: 0.08, size: 0.035, life: 1.1, fall: -0.9, up: 0.25, spread: 0 })
  }

  seen(length, colour) { this.eyeLeft = this.eyeLength = length; this.eye.material.color.set(colour).lerp(WHITE, 0.35); this.ward.material.color.copy(this.eye.material.color); this.under.material.color.copy(this.eye.material.color) }

  updateSigns(dt, foe, high, mid) {
    this.eyeLeft = Math.max(0, this.eyeLeft - dt)
    const gone = 1 - this.eyeLeft / this.eyeLength, open = Math.min(1, gone * this.eyeLength / 0.22), m = this.eye.material
    this.eye.visible = this.eyeLeft > 0
    if (this.eye.visible && foe) {
      const size = 0.42 * (1 + (1 - open) * 0.9)
      this.eye.position.set(foe.x, high + 0.12, foe.z); this.eye.scale.set(size, size * (0.15 + 0.85 * open), 1)
      m.opacity = open * Math.min(1, this.eyeLeft / 0.3)
    }
    const w = this.ward.material
    w.opacity += ((this.warded && foe ? 0.85 : 0) - w.opacity) * Math.min(1, dt * 9)
    this.ward.visible = this.under.visible = w.opacity > 0.02
    this.under.material.opacity = w.opacity
    if (this.ward.visible && foe) { this.ward.position.set(foe.x, mid, foe.z); this.ward.scale.setScalar(1.02 + Math.sin(this.time * 5) * 0.02); w.rotation = this.time * 0.5; this.under.position.x = foe.x; this.under.position.z = foe.z; this.under.rotation.y = -this.time * 0.4 }
  }

  // ---- what the one that swims through the air does ----------------------------

  makeWinds() {
    // A thin sickle of light: its two arcs meet in points at both ends.
    const s = new THREE.Shape()
    s.absarc(-1.1, 0, 1.36, -0.6, 0.6, false); s.absarc(-1.62, 0, 1.81, 0.436, -0.436, true)
    const g = new THREE.ShapeGeometry(s, 28)
    g.computeBoundingBox()
    const { min, max } = g.boundingBox
    g.translate(-(min.x + max.x) / 2, -(min.y + max.y) / 2, 0).scale(1 / (max.y - min.y), 1 / (max.y - min.y), 1)
    const glow = (opacity) => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
    this.blade = new THREE.Group()
    // On a bright wall added light is hardly seen, so there is a dark edge behind it.
    const back = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x07222c, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })), core = new THREE.Mesh(g, glow(0.95)), hazy = new THREE.Mesh(g, glow(0.4))
    back.scale.set(2.1, 1.05, 1); hazy.scale.set(3, 1.02, 1)
    this.bladeParts = [back, core, hazy]
    this.bladeSpin = new THREE.Group(); this.bladeSpin.add(...this.bladeParts); this.blade.add(this.bladeSpin)
    this.blade.visible = false
    this.group.add(this.blade)
    // Where it will come down: a ring that fills up.
    this.drop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { k: { value: 0 }, show: { value: 0 }, safe: { value: 0 }, t: { value: 0 } },
      vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 u; uniform float k, show, safe, t;
        void main(){ float r = length(u); if (r > 1.) discard;
          float edge = smoothstep(.88, .93, r) * (1. - smoothstep(.985, 1., r)), inner = (1. - smoothstep(k, k + .015, r)), a = atan(u.y, u.x);
          float marks = smoothstep(.55, .62, fract(a * 1.9099 + t * .35)) * smoothstep(.76, .8, r) * (1. - smoothstep(.86, .88, r));
          gl_FragColor = vec4(mix(vec3(1., .2, .08), vec3(.05, .02, .03), inner * .75), (edge * .95 + marks * .7 + .2 + inner * .42) * show * (1. - safe * .5)); }` }))
    this.drop.position.y = 0.013
    this.drop.scale.setScalar(WAYS.dive.reach)
    this.drop.visible = false
    this.group.add(this.drop)
    // The thick air round a monster under the veil.
    this.shroud = new THREE.Sprite(new THREE.SpriteMaterial({ map: rim(), transparent: true, opacity: 0, depthWrite: false, depthTest: false })); this.shroud.visible = false; this.shroud.renderOrder = 4; this.group.add(this.shroud) // its foot reaches below the floor, which would cut it off
  }

  updateWinds(dt, fight, me) {
    const foe = fight?.foe, d = foe?.data, cutting = foe?.act === 'blade' && foe.phase !== 'open' && !fight.result, B = this.blade
    B.visible = cutting
    if (cutting) {
      const k = Math.min(1, foe.t / foe.length), warn = foe.phase === 'warn', yaw = warn ? foe.yaw : d.yaw, run = warn ? 0.5 : 0.5 + (d.run - 0.1) * k
      const from = warn ? foe : d.from, y = foe.mid + foe.y, aim = warn ? y : y + (me.y - 0.03 - y) * Math.min(1, k * 1.15)
      B.position.set(from.x + Math.sin(yaw) * run, aim, from.z + Math.cos(yaw) * run)
      B.rotation.y = yaw
      this.bladeSpin.rotation.z = -d.slant
      const size = warn ? 0.5 + smooth(k * 1.4) * 0.95 : 1.45, right = d.atMe !== false && leaning(me, d.slant)
      this.bladeSpin.scale.set(size * (warn ? 0.7 : 1), size, 1)
      const [back, core, hazy] = this.bladeParts, on = warn ? 0.35 + k * 0.5 : 1
      core.material.color.set(right ? 0x9dffcf : 0xffffff); hazy.material.color.copy(this.windColour || WHITE)
      back.material.opacity = 0.6 * on; core.material.opacity = 0.95 * on; hazy.material.opacity = 0.45 * on
      if (!warn && (this.trail = (this.trail || 0) - dt) <= 0) { this.trail = 0.02; const a = (Math.random() - 0.5) * size; this.burst({ x: B.position.x + Math.sin(d.slant) * a * Math.cos(yaw), y: aim + Math.cos(d.slant) * a, z: B.position.z - Math.sin(d.slant) * a * Math.sin(yaw) }, { count: 1, colour: hazy.material.color, speed: 0.15, size: 0.05, life: 0.35, fall: 0, up: 0 }) }
    }
    const hops = foe?.act === 'charge' && !!foe.data.spot, falling = ((foe?.act === 'dive' && (foe.phase === 'warn' || foe.phase === 'fall')) || (hops && foe.phase !== 'open')) && !fight.result, u = this.drop.material.uniforms
    u.t.value = this.time
    u.show.value += ((falling ? 1 : 0) - u.show.value) * Math.min(1, dt * 12)
    this.drop.visible = u.show.value > 0.02
    if (falling) {
      this.drop.scale.setScalar(hops ? RULES.bound.reach : WAYS.dive.reach); this.drop.position.x = d.spot.x; this.drop.position.z = d.spot.z
      u.k.value = foe.phase !== 'warn' ? 1 : (foe.t / foe.length) * 0.92
      u.safe.value += ((Math.hypot(me.x - d.spot.x, me.z - d.spot.z) > (hops ? RULES.bound.reach : WAYS.dive.reach) ? 1 : 0) - u.safe.value) * Math.min(1, dt * 18)
    } else u.safe.value = 0
    const w = this.shroud, m = w.material, on = fight?.veil > 0 && !fight.result
    m.opacity += ((on ? 0.6 * Math.min(1, fight.veil / 0.8) : 0) - m.opacity) * Math.min(1, dt * 6)
    w.visible = m.opacity > 0.02
    if (w.visible && foe) { w.position.set(foe.x, (fight.kind.floats ? foe.mid : 0.45) + foe.y, foe.z); w.scale.setScalar(1.35 + Math.sin(this.time * 1.7) * 0.05); m.rotation = -this.time * 0.22 }
  }

  // ---- every frame -----------------------------------------------------------

  update(dt, fight, me) {
    this.time += dt
    this.updateSparks(dt)
    for (const t of this.tracers) t.material.opacity = Math.max(0, t.material.opacity - dt * 9)
    for (const s of this.seals) if (s.visible) { const k = Math.min(1, (s.age += dt) / 0.26); s.scale.setScalar(s.from + (s.to - s.from) * (1 - (1 - k) ** 2)); s.material.rotation += dt * 5; s.material.opacity = 1 - k * k; s.visible = k < 1 }

    const foe = fight?.foe
    const u = this.laneMaterial.uniforms
    const charging = foe?.act === 'charge' && !foe.data.spot && (foe.phase === 'warn' || foe.phase === 'run') && !fight.result
    u.t.value = this.time
    u.show.value += ((charging ? 1 : 0) - u.show.value) * Math.min(1, dt * 12)
    if (charging) {
      u.near.value = foe.phase === 'warn' ? foe.t / foe.length : 1
      u.safe.value += ((fight.offLane(me) > RULES.lane ? 1 : 0) - u.safe.value) * Math.min(1, dt * 18)
    } else { u.safe.value = 0; if (u.show.value < 0.02) this.lane.visible = false }

    this.updateRift(dt, fight, me)
    this.updateRocks(fight?.rocks || [], dt)
    if (!fight?.fires.length) for (const f of this.flames) f.fire = null
    this.updateFlames(dt)
    this.updateSigns(dt, foe, (fight?.kind.tall || 0.75) + (foe?.y || 0), fight?.kind.floats ? foe.mid + foe.y : 0.42)
    this.updateWinds(dt, fight, me)
    this.storm.update(dt, fight, me)
    this.heaven.update(dt, fight, me)
    if (fight?.snares.length || this.knots?.size) this.updateSnares(fight?.snares || [], dt)
    this.updateGate(dt)
    this.debris = this.debris.filter((d) => {
      d.age += dt
      d.vy -= 7 * dt
      d.m.position.x += d.vx * dt; d.m.position.y += d.vy * dt; d.m.position.z += d.vz * dt
      if (d.m.position.y < 0.02) { d.m.position.y = 0.02; d.vy *= -0.32; d.vx *= 0.6; d.vz *= 0.6; d.spin *= 0.5 }
      d.m.rotation.x += d.spin * dt; d.m.rotation.y += d.spin * 0.7 * dt
      if (d.age > 2.2) d.m.scale.multiplyScalar(Math.max(0, 1 - dt * 5))
      if (d.age < 3) return true
      this.group.remove(d.m); d.m.geometry.dispose(); return false
    })
    // What can hurt keeps the time of the fight, which a close dodge slows down.
    const slow = fight && !fight.result ? fight.pace : 1
    this.rings = this.rings.filter((r) => {
      r.age += r.speed ? dt * slow : dt
      if (r.wall && !r.turned && r.age * r.speed >= r.wall) { r.turned = true; this.turnedBack?.() }
      const k = r.age / r.length
      if (r.speed) { const run = r.age * r.speed, far = 0.05 + (r.wall && run > r.wall ? Math.max(0, 2 * r.wall - run) : run); r.m.scale.set(far, 1, far); r.m.material.opacity = 0.85 * Math.max(0, 1 - k ** 3) }
      else { r.m.scale.setScalar(0.15 + r.size * (1 - (1 - k) ** 2)); r.m.material.opacity = Math.max(0, 1 - k) }
      if (k < 1) return true
      this.group.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); return false
    })
    if (!this.hole) return
    this.hole.material.color.setScalar(Math.min(1, this.bright))
    this.hole.material.opacity += (this.holeTarget - this.hole.material.opacity) * Math.min(1, dt * 5)
  }

  openHole(at, colour) { this.hole.position.set(at.x, 0.004, at.z); this.hole.scale.setScalar(0.72); this.holeTarget = 0.92; this.gate(at, { colour, size: 0.98 }) }
  closeHole() { this.holeTarget = 0; if (this.gateSign) this.gateSign.aim.left = Math.min(this.gateSign.aim.left, 0.5) } // one that has gone out stays out
}

const WHITE = new THREE.Color(0xffffff)
const canvas = (size, draw) => { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }

let ringMap = null
function ringTexture() {
  return (ringMap ||= canvas(128, (g) => {
    g.strokeStyle = '#fff'; g.lineWidth = 7
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(64, 64, 54, i * Math.PI / 2 + 0.3, i * Math.PI / 2 + Math.PI / 2 - 0.3); g.stroke() }
  }))
}

// Broken ground the monster climbs out of, in case the picture of it did not load.
let holeMap = null
function holeTexture() {
  return (holeMap ||= canvas(256, (g) => {
    const edge = (r, rough, seed) => { g.beginPath(); for (let i = 0; i <= 48; i++) { const a = (i / 48) * 6.283, k = r * (1 + rough * (Math.sin(i * 2.7 + seed) + Math.sin(i * 5.3 + seed * 2)) * 0.5); g.lineTo(128 + Math.cos(a) * k, 128 + Math.sin(a) * k) } g.closePath() }
    g.fillStyle = 'rgba(96,80,64,.55)'; edge(118, 0.14, 1); g.fill()
    g.fillStyle = 'rgba(58,46,36,.9)'; edge(98, 0.12, 4); g.fill()
    const r = g.createRadialGradient(128, 128, 10, 128, 128, 88)
    r.addColorStop(0, '#050403'); r.addColorStop(0.8, '#120d09'); r.addColorStop(1, '#2b2018')
    g.fillStyle = r; edge(82, 0.1, 9); g.fill()
  }))
}
