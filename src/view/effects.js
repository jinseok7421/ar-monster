// Things that appear and vanish: warnings on the floor, shots, sparks, flying stones.
import * as THREE from 'three'
import { RULES } from '../game/fight.js'
import { WAYS } from '../game/attacks.js'
import { angleTo } from '../game/math.js'
import { glowTexture, rockShape, stoneMaterial, surfaces } from './beast.js'
import { band, circle, eye, rim } from './runes.js'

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
    this.makeTracers()
    this.makeSigns()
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
    const sample = new THREE.Mesh(this.rockGeometry, this.rockMaterial) // so that its material is ready before the first throw
    sample.visible = false
    this.group.add(sample)
    this.hole = new THREE.Mesh(new THREE.CircleGeometry(surfaces.hole ? 0.8 : 0.62, 40), new THREE.MeshBasicMaterial({ map: surfaces.hole || holeTexture(), transparent: true, opacity: 0, depthWrite: false }))
    this.hole.rotation.x = -Math.PI / 2
    this.hole.position.y = 0.004
    this.group.add(this.hole)
  }

  // ---- things to give to a pet ----------------------------------------------
  makeFood(colour) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), new THREE.MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: 0.7, roughness: 0.3, flatShading: true }))
    m.castShadow = true
    return m
  }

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
    m.castShadow = true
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
        void main(){ c = colour; a = look.y; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = look.x * high / max(.1, -p.z); }`,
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
          float arrow = fract(u.y * span * 2.6 - side * .42 - t * 1.6); float mark = smoothstep(.5, .56, arrow) * smoothstep(.98, .9, arrow);
          float fill = smoothstep(near + .02, near, u.y);
          vec3 c = vec3(1., .2, .08);
          float a = edge * .95 + mark * .55 + .16 + fill * .28; a *= smoothstep(0., .05, u.y) * smoothstep(1., .93, u.y);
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
            float rim = smoothstep(1.02, .62, abs(u.x - .5) * 2. + (n(p * 1.7) - .5) * .55) * smoothstep(0., .05, u.y) * smoothstep(1., .93, u.y);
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

  showLane({ from, yaw, run }) {
    this.lane.position.set(from.x, 0.012, from.z)
    this.lane.rotation.y = yaw
    this.lane.scale.set(RULES.lane * 2, 1, run + 0.35)
    this.laneMaterial.uniforms.span.value = run + 0.35
    this.lane.visible = true
  }

  // ---- shots -----------------------------------------------------------------

  makeTracers() {
    this.tracers = Array.from({ length: 5 }, () => {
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

  shot(from, to, strong) {
    const m = this.tracers[this.tracer = (this.tracer + 1) % this.tracers.length]
    m.position.copy(from)
    m.lookAt(this.world.localToWorld(new THREE.Vector3(to.x, to.y, to.z)))
    const d = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z)
    m.scale.set(strong ? 2.4 : 1, strong ? 2.4 : 1, d)
    const colour = strong ? 0x7fe9ff : 0xc9a6ff
    m.material.color.setHex(colour)
    m.material.opacity = 1
    const end = m.position.clone(), steps = strong ? 16 : 10
    for (let i = 1; i <= steps; i++) { const k = i / steps; this.burst({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, z: from.z + (to.z - from.z) * k }, { count: 1, colour, speed: 0.12, size: (strong ? 0.05 : 0.032) * (0.35 + k), life: 0.16 + k * 0.16, fall: 0, up: 0, spread: 0.015 }) }
    this.seal(end, colour, 0.05, strong ? 0.17 : 0.11)
    if (d < 6.5) this.seal(to, colour, 0.08, strong ? 0.46 : 0.26)
  }

  // ---- stones ----------------------------------------------------------------

  updateRocks(list, dt) {
    const alive = new Set()
    for (const r of list) {
      alive.add(r.id)
      let v = this.rocks.get(r.id)
      if (!v) {
        const mesh = new THREE.Mesh(this.rockGeometry, this.rockMaterial)
        mesh.castShadow = true
        const aim = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTexture(), color: 0xffd36b, transparent: true, depthTest: false, depthWrite: false }))
        const spot = new THREE.Mesh(this.spotGeometry, new THREE.MeshBasicMaterial({ color: 0xff4a22, transparent: true, side: THREE.DoubleSide, depthWrite: false }))
        spot.rotation.x = -Math.PI / 2
        spot.position.set(r.to.x, 0.014, r.to.z)
        this.group.add(mesh, aim, spot)
        v = { mesh, aim, spot }
        this.rocks.set(r.id, v)
      }
      const k = Math.min(1, r.t / r.length)
      v.mesh.position.set(r.x, r.y, r.z)
      v.mesh.rotation.x += dt * 6; v.mesh.rotation.z += dt * 4
      v.aim.position.copy(v.mesh.position)
      v.aim.scale.setScalar(0.5 - k * 0.24)
      v.spot.material.opacity = 0.35 + k * 0.6
    }
    for (const [id, v] of this.rocks) if (!alive.has(id)) { this.group.remove(v.mesh, v.aim, v.spot); v.aim.material.dispose(); v.spot.material.dispose(); this.rocks.delete(id) }
  }

  throwPieces(pieces, from) {
    for (const { at, geometry } of pieces) {
      const p = this.world.worldToLocal(at.clone())
      for (let i = 0; i < 3; i++) {
        const m = new THREE.Mesh(geometry.clone(), this.rockMaterial)
        m.scale.setScalar(0.35 + Math.random() * 0.35)
        m.position.copy(p)
        m.castShadow = true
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

  // A low wall of light running outwards along the floor.
  wave({ x, z, speed }, colour) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.14, 72, 1, true), new THREE.MeshBasicMaterial({ map: this.waveMap ||= Object.assign(band().clone(), { needsUpdate: true }), color: new THREE.Color(colour).multiplyScalar(1.15), transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }))
    this.waveMap.repeat.x = 2
    m.position.set(x, 0.07, z)
    this.group.add(m)
    this.rings.push({ m, speed, length: WAYS.wave.life, age: 0 })
    this.ring({ x, z }, colour, 0.9, 0.5)
  }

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

  updateSigns(dt, foe, high) {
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
    if (this.ward.visible && foe) { this.ward.position.set(foe.x, 0.42, foe.z); this.ward.scale.setScalar(1.02 + Math.sin(this.time * 5) * 0.02); w.rotation = this.time * 0.5; this.under.position.x = foe.x; this.under.position.z = foe.z; this.under.rotation.y = -this.time * 0.4 }
  }

  // ---- every frame -----------------------------------------------------------

  update(dt, fight, me) {
    this.time += dt
    this.updateSparks(dt)
    for (const t of this.tracers) t.material.opacity = Math.max(0, t.material.opacity - dt * 9)
    for (const s of this.seals) if (s.visible) { const k = Math.min(1, (s.age += dt) / 0.26); s.scale.setScalar(s.from + (s.to - s.from) * (1 - (1 - k) ** 2)); s.material.rotation += dt * 5; s.material.opacity = 1 - k * k; s.visible = k < 1 }

    const foe = fight?.foe
    const u = this.laneMaterial.uniforms
    const charging = foe?.act === 'charge' && (foe.phase === 'warn' || foe.phase === 'run') && !fight.result
    u.t.value = this.time
    u.show.value += ((charging ? 1 : 0) - u.show.value) * Math.min(1, dt * 12)
    if (charging) {
      u.near.value = foe.phase === 'warn' ? foe.t / foe.length : 1
      u.safe.value += ((fight.offLane(me) > RULES.lane ? 1 : 0) - u.safe.value) * Math.min(1, dt * 18)
    } else { u.safe.value = 0; if (u.show.value < 0.02) this.lane.visible = false }

    this.updateRocks(fight?.rocks || [], dt)
    if (!fight?.fires.length) for (const f of this.flames) f.fire = null
    this.updateFlames(dt)
    this.updateSigns(dt, foe, fight?.kind.tall || 0.75)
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
    const slow = fight && !fight.result && fight.slow > 0 ? RULES.focusSlow : 1
    this.rings = this.rings.filter((r) => {
      r.age += r.speed ? dt * slow : dt
      const k = r.age / r.length
      if (r.speed) { const far = 0.05 + r.age * r.speed; r.m.scale.set(far, 1, far); r.m.material.opacity = 0.85 * Math.max(0, 1 - k ** 3) }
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
