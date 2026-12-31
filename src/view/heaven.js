// The sky a gatekeeper brings along: clouds that close around the room, and a great circle that rises behind it.
// The floor and all that stands on it nearby stay as clear as the camera shows them, as the player walks there.
import * as THREE from 'three'
import { mayFlash } from './flash.js'
import { circle } from './runes.js'
import { SPECIES } from '../game/species.js'

const LOOKS = {
  ure: { dark: 0x120d26, cloud: 0x5a4aa0, speed: 1, most: 0.64, far: [4, 9] }, // a storm: far lightning now and then
  maru: { dark: 0x1c120a, cloud: 0x9a6c3c, speed: 0.4, most: 0.57 }, // dust of old stone, almost still
  legend: { dark: 0x0c1826, cloud: 0x4f7a8c, speed: 0.7, most: 0.6 }, // high thin air
  shadow: { dark: 0x07060d, cloud: 0x2f2a55, speed: 0.55, most: 0.74 }, // the end of the way: nearly night
}
const RISE = 2.4, TILT = 0.19 // seconds until it is all there; how high the circle stands over the eyes

// Soft noise that repeats, so that no seam shows where the clouds close.
let noiseMap = null
function noise() {
  if (noiseMap) return noiseMap
  const n = 128, data = new Uint8Array(n * n * 4), sum = new Float32Array(n * n)
  for (const [cells, share] of [[4, 0.5], [8, 0.27], [16, 0.15], [32, 0.08]]) {
    const at = Array.from({ length: cells * cells }, Math.random), get = (x, y) => at[(y % cells) * cells + (x % cells)]
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = x / n * cells, v = y / n * cells, i = Math.floor(u), j = Math.floor(v), a = (u - i) ** 2 * (3 - 2 * (u - i)), b = (v - j) ** 2 * (3 - 2 * (v - j))
      sum[y * n + x] += share * ((get(i, j) * (1 - a) + get(i + 1, j) * a) * (1 - b) + (get(i, j + 1) * (1 - a) + get(i + 1, j + 1) * a) * b)
    }
  }
  sum.forEach((s, i) => { data.fill(Math.round(s * 255), i * 4, i * 4 + 4) })
  noiseMap = new THREE.DataTexture(data, n, n)
  noiseMap.wrapS = noiseMap.wrapT = THREE.RepeatWrapping
  noiseMap.minFilter = noiseMap.magFilter = THREE.LinearFilter
  noiseMap.needsUpdate = true
  return noiseMap
}

export class Heaven {
  constructor(world) { this.world = world; this.want = 0; this.at = new THREE.Vector3(0, 0, -1) }

  make() {
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.62), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.BackSide,
      uniforms: { t: { value: 0 }, show: { value: 0 }, most: { value: 0.7 }, flash: { value: 0 }, from: { value: 0 }, far: { value: 0 }, at: { value: this.at }, turn: { value: 0 }, dark: { value: new THREE.Color() }, cloud: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, soft: { value: noise() }, sign: { value: circle() } },
      // Around the eye wherever it goes, and behind everything else.
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 14., 1.); }',
      fragmentShader: `varying vec3 d; uniform float t, show, most, flash, from, turn, far; uniform vec3 at, dark, cloud, glow; uniform sampler2D soft, sign;
        void main(){ vec3 n = normalize(d); float h = n.y, way = atan(n.z, n.x) / 6.2832;
          float a = texture2D(soft, vec2(way * 3. + t * .008, h * .9 - t * .004)).r, b = texture2D(soft, vec2(way * 7. - t * .017, h * 2.1 + a * .35)).r;
          float e = texture2D(soft, vec2(way * 13. + t * .02, h * 4.6 + b * .3)).r, c = smoothstep(.36, .66, a * .5 + b * .3 + e * .2);
          float rise = smoothstep(-.14, .34, h + (c - .5) * .12 - (1. - show) * .5); // nothing over the floor, and at the height of a face only a haze
          float off = fract(way - from + .5) - .5, lit = flash * exp(-off * off * 170.) * (.12 + .88 * c * c);
          float zig = (texture2D(soft, vec2(h * 1.3, from * 3.)).r - .5) * .1 + (texture2D(soft, vec2(h * 5., from * 7.)).r - .5) * .035;
          float bolt = far * flash * flash * (1. - smoothstep(.0008, .004, abs(off - zig))) * smoothstep(-.12, .02, h); // a flash far away, behind the clouds
          vec3 col = mix(mix(dark, cloud, c * .8), mix(glow, vec3(1.), .55), min(1., lit * .75 + bolt * (1. - .5 * c)));
          float alpha = rise * show * min(1., most * (.575 + .385 * c) + lit * .25 + bolt);
          vec3 side = normalize(cross(vec3(0., 1., 0.), at)), up = cross(at, side); float f = dot(n, at);
          vec2 q = vec2(dot(n, side), dot(n, up)) / max(f, .01) / .44; float s = sin(turn), k = cos(turn); q = mat2(k, -s, s, k) * q;
          if (f > 0. && dot(q, q) < 1.) { vec4 w = texture2D(sign, q * .5 + .5); float o = w.a * w.r * show * smoothstep(-.3, 0., h) * (.85 - .5 * c + lit); col = mix(col, glow * 1.25, o); alpha = max(alpha, o * .8); }
          gl_FragColor = vec4(col, min(.92, alpha)); }`,
    }))
    this.dome.frustumCulled = false
    this.dome.renderOrder = -100
    this.dome.visible = false
    this.world.add(this.dome)
  }

  // Made before it is needed: at the moment a keeper appears nothing may stall.
  prepare(renderer) {
    if (!this.dome) this.make()
    // Stage.warm() sends the pictures along, except in WebXR.
    if (renderer.xr.isPresenting) for (const { value } of [this.dome.material.uniforms.soft, this.dome.material.uniforms.sign]) renderer.initTexture(value)
  }

  // The keeper is at `at`, the player at `me`: the circle rises behind it.
  open(species, colour, at, me) {
    const look = LOOKS[species] || (SPECIES[species]?.grade === 5 && LOOKS.legend)
    if (!look) return this.close() // what is still fading keeps its own look
    this.look = look
    if (!this.dome) this.make()
    const u = this.dome.material.uniforms
    u.dark.value.set(look.dark); u.cloud.value.set(look.cloud); u.glow.value.set(colour); u.most.value = look.most; u.far.value = look.far ? 1 : 0
    this.want = 1; this.wait = 5
    this.face(at, me, 1)
  }
  close() { this.want = 0 }

  face(at, me, k) {
    const x = at.x - me.x, z = at.z - me.z, d = Math.hypot(x, z)
    if (d < 0.6) return // too near to tell where behind it is
    const { at: v } = this
    v.set(v.x + (x / d - v.x) * k, TILT, v.z + (z / d - v.z) * k).normalize()
  }

  flash(strong, way = Math.random()) {
    if (!this.dome || !this.want || !mayFlash()) return
    const u = this.dome.material.uniforms
    if (this.calm) strong *= 0.35 // for eyes that do not bear flashes
    if (strong > u.flash.value) { u.flash.value = strong; u.from.value = way }
  }

  update(dt, fight, me) {
    if (!this.dome) return
    const u = this.dome.material.uniforms, s = u.show.value
    u.show.value = this.want > s ? Math.min(1, s + dt / RISE) : Math.max(0, s - dt / 1.6)
    this.dome.visible = u.show.value > 0
    if (!this.dome.visible) return
    u.t.value += dt * this.look.speed; u.turn.value += dt * 0.05
    u.flash.value *= Math.max(0, 1 - dt * 4.5)
    if (fight && !fight.result) this.face(fight.foe, me, Math.min(1, dt * 0.7))
    if (this.look.far && (this.wait -= dt) < 0) { const [least, most] = this.look.far; this.wait = least + Math.random() * (most - least); this.flash(0.45) }
  }
}
