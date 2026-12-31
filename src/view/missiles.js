// The things that are thrown, each a small coloured body. All share one material, so the graphics chip has one program to learn.
import * as THREE from 'three'

const V = THREE.Vector3
let shared = null
// Plain colours looked like building bricks: they get a grain, darker hollows and a rim that glows.
function lively(m) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOwn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vOwn;
      float grainHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float grain(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 o = vec2(0., 1.);
        return mix(mix(mix(grainHash(i), grainHash(i + o.yxx), f.x), mix(grainHash(i + o.xyx), grainHash(i + o.yyx), f.x), f.y), mix(mix(grainHash(i + o.xxy), grainHash(i + o.yxy), f.x), mix(grainHash(i + o.xyy), grainHash(i + o.yyy), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float veins = grain(vOwn * 34. + grain(vOwn * 21.) * 2.4), fine = grain(vOwn * 120.);
      diffuseColor.rgb *= .62 + .5 * smoothstep(.15, .75, veins) + .16 * (fine - .5);`)
      .replace('#include <opaque_fragment>', `float rim = pow(1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.), 2.6);
      outgoingLight += (vColor.rgb * .8 + .35) * rim * .75;
      #include <opaque_fragment>`)
  }
  return m
}
export const missileMaterial = () => (shared ||= lively(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0, emissive: 0xffffff, emissiveIntensity: 0.04 })))

// [geometry, colour or (point) => colour] -> one geometry
export function join(parts) {
  const at = [], normal = [], tint = [], c = new THREE.Color(), v = new V()
  for (const [shape, colour] of parts) {
    const g = shape.index ? shape.toNonIndexed() : shape, p = g.attributes.position, n = g.attributes.normal
    for (let i = 0; i < p.count; i += 3) {
      for (let k = 0; k < 3; k++) { c.set(typeof colour === 'function' ? colour(v.fromBufferAttribute(p, i + k)) : colour); at.push(p.getX(i + k), p.getY(i + k), p.getZ(i + k)); normal.push(n.getX(i + k), n.getY(i + k), n.getZ(i + k)); tint.push(c.r, c.g, c.b) }
    }
  }
  const out = new THREE.BufferGeometry()
  for (const [name, list] of [['position', at], ['normal', normal], ['color', tint]]) out.setAttribute(name, new THREE.Float32BufferAttribute(list, 3))
  return out
}
export const lump = (r, detail, rough) => { // a ball with dents; corners that lie together stay together
  const g = new THREE.IcosahedronGeometry(r, detail + 2), p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + rough * Math.sin(x * 91 + y * 47) * Math.cos(z * 83 - y * 29); p.setXYZ(i, x * k, y * k, z * k) }
  return g
}
export const blend = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, k))).getHex()
export const pick = (list) => (v) => list[Math.abs(Math.floor(Math.sin(v.x * 713 + v.y * 311 + v.z * 197) * 997)) % list.length]
const petal = (n, i, r, long, wide, thick) => new THREE.SphereGeometry(1, 14, 10).scale(wide, long, thick).translate(0, r, 0).rotateZ((i / n) * Math.PI * 2)

const MAKE = {
  snow: () => join([[lump(0.105, 2, 0.07), pick([0xffffff, 0xe6f4ff, 0xd3eaff])]]),
  ember: () => join([[lump(0.08, 2, 0.05), (v) => { const k = Math.sin(v.x * 60 + v.y * 25) * Math.cos(v.z * 55 - v.y * 30); return k > 0.35 ? 0xfff3a8 : k > -0.2 ? 0xffc23c : 0xff8420 }]]),
  water: () => join([[new THREE.SphereGeometry(0.095, 26, 18), (v) => blend(0x3aa8ea, 0xc8f6ff, (v.y * 0.8 - v.x * 0.6) / 0.19 + 0.5)], [new THREE.SphereGeometry(0.03, 14, 10).translate(0.1, 0.075, 0), 0xc6f3ff], [new THREE.SphereGeometry(0.02, 14, 10).translate(-0.11, -0.06, 0.03), 0xc6f3ff]]),
  crystal: () => join([[new THREE.OctahedronGeometry(1, 0).scale(0.06, 0.135, 0.06), pick([0xffc4ea, 0xff8fd4, 0xff6cc4])], [new THREE.OctahedronGeometry(1, 0).scale(0.034, 0.085, 0.034).rotateZ(0.7).translate(-0.05, -0.03, 0.02), 0xffa8de], [new THREE.OctahedronGeometry(1, 0).scale(0.03, 0.075, 0.03).rotateZ(-0.8).translate(0.05, -0.04, -0.01), 0xffd6f0]]),
  flower: () => join([...[0, 1, 2, 3, 4].map((i) => [petal(5, i, 0.062, 0.052, 0.042, 0.018), i % 2 ? 0x9cc8ff : 0xb6d8ff]), [new THREE.SphereGeometry(0.034, 16, 12).scale(1, 1, 0.8), 0xffd84a]]),
  sun: () => join([[new THREE.SphereGeometry(0.066, 22, 16), 0xffe27a], ...[...Array(8).keys()].map((i) => [new THREE.ConeGeometry(0.026, 0.06, 10).translate(0, 0.095, 0).rotateZ((i / 8) * Math.PI * 2), i % 2 ? 0xffb52e : 0xff9a2a])]),
  nut: () => join([[new THREE.SphereGeometry(0.068, 20, 14).scale(1, 1.25, 1).translate(0, -0.02, 0), (v) => blend(0xd9964e, 0xa8622a, v.x / 0.13 + 0.5)], [new THREE.ConeGeometry(0.018, 0.035, 10).rotateX(Math.PI).translate(0, -0.115, 0), 0x8a4f22], [new THREE.SphereGeometry(0.08, 20, 9, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1).translate(0, 0.02, 0), pick([0x7a5230, 0x6a4526, 0x8a5f3a])], [new THREE.CylinderGeometry(0.01, 0.013, 0.045, 5).translate(0, 0.095, 0), 0x5a3a20]]),
  radish: () => join([[new THREE.SphereGeometry(0.075, 24, 18).scale(1, 1.15, 1), (v) => (v.y > 0.045 ? 0xbfe39a : 0xfbfbf2)], [new THREE.ConeGeometry(0.03, 0.09, 14).rotateX(Math.PI).translate(0, -0.115, 0), 0xf1f0e2], ...[0, 1, 2, 3, 4].map((i) => [new THREE.SphereGeometry(1, 10, 8).scale(0.018, 0.058, 0.03).translate(0, 0.055, 0).rotateX(0.55).rotateY((i / 5) * Math.PI * 2).translate(0, 0.075, 0), i % 2 ? 0x57b04a : 0x76cc5c])]),
  ink: () => join([[lump(0.09, 2, 0.045), (v) => blend(0x2c2550, 0x9c8cff, (v.y * 0.8 - v.x * 0.6) / 0.2 + 0.3)], [new THREE.SphereGeometry(0.028, 14, 10).translate(0.105, 0.03, 0), 0x3a3170], [new THREE.SphereGeometry(0.02, 14, 10).translate(-0.09, -0.075, 0.02), 0x3a3170]]),
  // for a pet to eat
  acorn: () => MAKE.nut().scale(0.62, 0.62, 0.62),
  candy: () => join([[new THREE.SphereGeometry(0.04, 20, 14), 0xffc2dc], ...[...Array(18).keys()].map((i) => { const y = 1 - (i + 0.5) / 9, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [new THREE.SphereGeometry(0.0135, 10, 8).translate(Math.cos(a) * r * 0.042, y * 0.042, Math.sin(a) * r * 0.042), [0xffd9e9, 0xffb3d3, 0xfff0c4][i % 3]] })]),
  peach: () => join([[new THREE.SphereGeometry(0.052, 24, 18).scale(1, 0.96, 0.94), (v) => blend(0xff8f8a, 0xffd9a8, v.y / 0.1 + 0.5)], [new THREE.SphereGeometry(1, 12, 9).scale(0.011, 0.005, 0.024).rotateX(-0.5).translate(0.004, 0.056, 0.02), 0x6cc05a], [new THREE.SphereGeometry(1, 12, 9).scale(0.011, 0.005, 0.02).rotateX(0.6).translate(-0.004, 0.056, -0.016), 0x57a84c], [new THREE.CylinderGeometry(0.003, 0.004, 0.02, 6).translate(0, 0.056, 0), 0x6b4526]]),
}
const made = {}
export const missileShape = (kind) => (MAKE[kind] ? (made[kind] ||= MAKE[kind]()) : null)
// What it leaves in the air behind it: colour, and how it falls.
export const TRAIL = { snow: [0xf2faff, 1.2], ember: [0xff9a3a, -0.8], water: [0x9be8ff, 2.4], crystal: [0xffb0e2, 0.3], sun: [0xffd860, -0.2], flower: [0xb6d8ff, 0.5], ink: [0x6a5ad0, 2] }
