// A monster on the screen: its body (a model, or a stand-in made of simple shapes),
// the glowing weak spot and the stone plates that crack and fly off.
import { wearing } from './worn.js'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { Motion } from './motion.js'
import { AIM, Swim } from './swim.js'
import { Bounce } from './bounce.js'
import { MOUTHS } from '../game/mouths.js'
import { EYE_CODE, Gaze, LID_CODE, LID_VARS } from './gaze.js'
import { JOINTS, Rig } from './rig.js'
import { kindAt, kindOf } from '../game/evolved.js'
import { random } from '../game/math.js'
import { carved, row } from './runes.js'
import { casts } from './shadow.js'

const models = new Map()

// By the name of the body, see `bodyKey`.
export function loadModel(species) {
  const url = kindAt(species).model
  if (!url) return Promise.resolve(null)
  if (!models.has(species)) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const get = (tries) => loader.loadAsync(url).then((g) => g.scene).catch(async (err) => {
      if (!tries) { console.warn('model', species, err); models.delete(species); return null } // a plain body stands in; asked again, it tries again
      await new Promise((r) => setTimeout(r, 700))
      return get(tries - 1)
    })
    models.set(species, get(3))
  }
  return models.get(species)
}

// Gives back the memory of a body nobody needs now. It is fetched again, mostly out of the browser's own store, when it is.
export function dropModel(species) {
  models.get(species)?.then((scene) => scene?.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m) { for (const k of ['map', 'emissiveMap']) m[k]?.dispose(); m.dispose() } }))
  models.delete(species)
}

// Pictures of real surfaces: the grain of stone, and a hole broken through a floor.
export const surfaces = { stone: null, hole: null }
let surfacesWait = null
export function loadSurfaces() {
  return (surfacesWait ||= Promise.all([['stone', 'stone.jpg'], ['hole', 'hole.webp']].map(async ([name, file]) => {
    try {
      const t = await new THREE.TextureLoader().loadAsync(new URL('../../assets/' + file, import.meta.url).href)
      if (name === 'stone') { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4 } else t.colorSpace = THREE.SRGBColorSpace
      surfaces[name] = t
    } catch (err) { console.warn('surface', name, err) } // plain stone and a drawn hole do as well
  })))
}

function crystal(r, h) {
  const g = new THREE.CylinderGeometry(r * 0.85, r * 0.7, h * 0.68, 6), tip = new THREE.ConeGeometry(r * 0.85, h * 0.32, 6)
  tip.translate(0, h * 0.5, 0)
  const whole = mergeGeometries([g, tip]), p = whole.attributes.position, uv = whole.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0, (p.getY(i) + h * 0.34) / h) // how far up: see glassy()
  return whole
}

// A horn: grows upwards out of its root and bends back by `curl` over its length, drifting `out` to its side. How far along: uv.y, see glassy().
function horn(r, length, curl = 0, out = 0, side = 1, ridges = 0, from = 0, N = 18, M = 7) {
  const at = new THREE.Vector3(), dir = new THREE.Vector3(), across = new THREE.Vector3(), over = new THREE.Vector3(), position = [], uv = [], index = [], path = []
  for (let i = 0; i <= N; i++) {
    const t = i / N, a = curl * t
    dir.set(out * side, Math.cos(a), -Math.sin(a)).normalize()
    across.set(1, 0, 0).addScaledVector(dir, -dir.x).normalize(); over.crossVectors(dir, across)
    path.push({ at: at.clone(), a })
    const wide = r * (1 - t) ** 0.75 * (1 + (ridges ? 0.13 * Math.cos(t * ridges * 6.2832) * (1 - t) : 0))
    for (let k = 0; k < M; k++) {
      const w = (k / M) * 6.2832, c = Math.cos(w) * wide, s = Math.sin(w) * wide
      position.push(at.x + across.x * c + over.x * s, at.y + across.y * c + over.y * s, at.z + across.z * c + over.z * s)
      uv.push(0, from + (1 - from) * t)
      if (i < N) { const p = i * M + k, q = i * M + ((k + 1) % M); index.push(p, q, p + M, q, q + M, p + M) }
    }
    at.addScaledVector(dir, length / N)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals()
  g.userData.path = path
  return g
}
// A branching horn: a stem and what grows out of it, each a little shorter than the one before.
function antler(r, length, curl, out, side) {
  const stem = horn(r, length, curl, out, side, 0, 0, 9, 6), { path } = stem.userData
  const tines = [[0.22, 0.42, -1.05, 0.1], [0.45, 0.4, -0.95, 0.5], [0.68, 0.3, -0.8, 0.1]].map(([t, l, lean, o], i) => {
    const { at, a } = path[Math.round(t * 9)]
    return horn(r * (0.62 - i * 0.1), length * l, 0.5, o, side, 0, t * 0.75, 4, 5).rotateX(-a - lean).translate(at.x, at.y, at.z)
  })
  return mergeGeometries([stem, ...tines])
}
// Dark as horn at the root, alight at the tips.
function hornlike(material, stony) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.stony = stony
    shader.vertexShader = 'varying float tall;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntall = uv.y;')
    shader.fragmentShader = 'varying float tall; uniform float stony;\n' + shader.fragmentShader
      .replace('#include <map_fragment>', 'diffuseColor.rgb *= .55 + .45 * clamp(tall, 0., 1.);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= pow(smoothstep(.45, 1., tall), 1.5) * (1. - .92 * stony);')
  }
  return material
}

// Light sits inside a crystal: deep at the root, bright towards the tip and along the edges.
function glassy(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying float tall;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntall = uv.y;')
    shader.fragmentShader = 'varying float tall;\n' + shader.fragmentShader
      .replace('#include <map_fragment>', 'diffuseColor.rgb *= .25 + .9 * clamp(tall, 0., 1.);')
      .replace('#include <emissivemap_fragment>', `float edge = 1. - abs(dot(normal, normalize(vViewPosition)));
        totalEmissiveRadiance *= .18 + 1.25 * pow(clamp(tall, 0., 1.), 1.6) + .55 * edge * edge;`)
  }
  return material
}

function rock(radius, seed, squash = 1) {
  const rand = random(seed)
  const g = new THREE.IcosahedronGeometry(radius, 2)
  const p = g.attributes.position, v = new THREE.Vector3()
  const cuts = Array.from({ length: 9 }, () => new THREE.Vector4().set(rand() - 0.5, rand() - 0.5, rand() - 0.5, 0)).map((c) => {
    const n = new THREE.Vector3(c.x, c.y, c.z).normalize()
    return { n, d: radius * (0.62 + rand() * 0.25) }
  })
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    for (const { n, d } of cuts) { const over = v.dot(n) - d; if (over > 0) v.addScaledVector(n, -over) } // chip flat faces off a ball
    v.y *= squash
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  // The picture of stone lies flat on every chipped face, 28 cm of it to a side.
  const n = g.attributes.normal, uv = g.attributes.uv, shift = rand()
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i))
    const [a, b] = x >= y && x >= z ? [p.getZ(i), p.getY(i)] : y >= z ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)]
    uv.setXY(i, a / 0.28 + shift, b / 0.28 + shift * 3)
  }
  return g
}

const NO_LIGHT = new THREE.Color(0)
// signs: colour of the writing cut into it, if any.
export function stoneMaterial(tone = 0x85807a, signs = null) {
  const m = new THREE.MeshStandardMaterial({ color: tone, roughness: 0.92, metalness: 0, flatShading: true })
  if (!surfaces.stone) return m
  m.map = m.bumpMap = surfaces.stone
  m.bumpScale = 1.6
  // The picture only makes the tone lighter and darker. Light from inside comes through its cracks.
  m.onBeforeCompile = (shader) => {
    shader.uniforms.signs = { value: carved() }
    shader.uniforms.signLight = { value: signs || NO_LIGHT }
    shader.fragmentShader = 'uniform sampler2D signs; uniform vec3 signLight;\n' + shader.fragmentShader
      .replace('#include <map_fragment>', `float grain = texture2D(map, vMapUv).g; diffuseColor.rgb *= pow(grain / .62, 1.7);
        float cut = signLight == vec3(0.) ? 0. : texture2D(signs, vMapUv).r; diffuseColor.rgb *= 1. - .75 * smoothstep(.05, .2, cut);`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= .12 + 5. * (1. - smoothstep(.16, .42, grain)); totalEmissiveRadiance += signLight * smoothstep(.45, .9, cut);')
  }
  return m
}
export const rockShape = rock

// Stand-in body, used until (or if) the model does not load.
function simpleBody(kind) {
  if (kind.floats || kind.upright) return simpleSwimmer(kind)
  const root = new THREE.Group()
  const fur = new THREE.MeshStandardMaterial({ color: kind.tone || 0x4a372a, roughness: 0.95 })
  const part = (name, parent, x, y, z) => { const j = new THREE.Group(); j.name = name; j.position.set(x, y, z); parent.add(j); return j }
  const ball = (j, rx, ry, rz, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), fur); m.scale.set(rx, ry, rz); m.position.set(x, y, z); j.add(m) }
  const hips = part('hips', root, 0, 0.42, -0.25); ball(hips, 0.17, 0.18, 0.22)
  const spine = part('spine', hips, 0, 0.02, 0.2); ball(spine, 0.18, 0.2, 0.24)
  const chest = part('chest', spine, 0, 0.02, 0.2); ball(chest, 0.19, 0.21, 0.2)
  const neck = part('neck', chest, 0, 0.03, 0.14); ball(neck, 0.12, 0.13, 0.13, 0, 0, 0.05)
  const head = part('head', neck, 0, 0.01, 0.13); ball(head, 0.12, 0.11, 0.17, 0, 0, 0.08)
  part('jaw', head, 0, -0.06, 0.05)
  const t1 = part('tail1', hips, 0, 0.02, -0.18), t2 = part('tail2', t1, 0, 0, -0.14), t3 = part('tail3', t2, 0, 0, -0.13)
  ball(t1, 0.07, 0.07, 0.1, 0, 0, -0.05); ball(t2, 0.055, 0.055, 0.09, 0, 0, -0.05); ball(t3, 0.04, 0.04, 0.09, 0, 0, -0.05)
  for (const [n, body, x, z] of [['FL', chest, 0.13, 0.04], ['FR', chest, -0.13, 0.04], ['BL', hips, 0.12, -0.04], ['BR', hips, -0.12, -0.04]]) {
    const a = part(n + '1', body, x, -0.12, z), b = part(n + '2', a, 0, -0.15, 0), c = part(n + '3', b, 0, -0.13, 0)
    ball(a, 0.065, 0.1, 0.07, 0, -0.06); ball(b, 0.05, 0.09, 0.05, 0, -0.06); ball(c, 0.055, 0.03, 0.075, 0, -0.01, 0.02)
  }
  return root
}

function simpleSwimmer(kind) {
  const root = new THREE.Group(), skin = new THREE.MeshStandardMaterial({ color: kind.tone || 0x3b4a55, roughness: 0.9 })
  const part = (name, parent, x, y, z) => { const j = new THREE.Group(); j.name = name; j.position.set(x, y, z); parent.add(j); return j }
  const ball = (j, rx, ry, rz, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), skin); m.scale.set(rx, ry, rz); m.position.set(x, y, z); j.add(m) }
  const hips = part('hips', root, 0, kind.mid, 0), spine = part('spine', hips, 0, 0.02, 0), chest = part('chest', spine, 0, 0, 0.18)
  ball(spine, 0.3, 0.15, 0.4)
  const neck = part('neck', chest, 0, 0, 0.14), head = part('head', neck, 0, 0.01, 0.1); ball(head, 0.09, 0.08, 0.13, 0, 0, 0.05)
  part('jaw', head, 0, -0.04, 0.03)
  const tail = part('tail1', hips, 0, -0.02, -0.36); ball(tail, 0.04, 0.03, 0.12, 0, 0, -0.08)
  for (const [n, body, way, z, long] of [['FL', chest, 1, 0.04, 0.2], ['FR', chest, -1, 0.04, 0.2], ['BL', hips, 1, -0.28, 0.1], ['BR', hips, -1, -0.28, 0.1]]) {
    const a = part(n + '1', body, way * 0.24, -0.02, z), b = part(n + '2', a, way * long, 0, -0.04)
    ball(a, long * 0.6, 0.03, 0.1, way * long * 0.5); ball(b, long * 0.75, 0.02, 0.08, way * long * 0.6, 0, -0.04)
  }
  return root
}

export class Beast {
  constructor(species, model, { variant = 0, scale = 1, form = null, evolved = 0, wild = false, shadow = false, gift = null } = {}) {
    const kind = kindOf({ species, evolved })
    this.kind = kind
    this.variant = variant
    this.root = new THREE.Group()
    this.body = model ? clone(model) : simpleBody(kind)
    this.root.add(this.body)
    this.root.scale.setScalar(scale)
    this.skins = []
    this.gaze = new Gaze(species + (evolved ? '+' : ''))
    this.body.traverse((o) => {
      if (!o.isMesh) return
      casts(o)
      o.receiveShadow = false
      o.frustumCulled = false
      o.material = o.material.clone()
      if (kind.variants?.[variant]) o.material.color.multiply(new THREE.Color(kind.variants[variant].tint)).multiplyScalar(kind.variants[variant].light || 1)
      // A blow lights up the whole skin, on top of whatever glows by itself.
      const flash = { value: new THREE.Color(0, 0, 0) }, gone = this.gone ||= { value: 0 }, stony = this.stony ||= { value: 0 }, dusk = { value: shadow ? 1 : 0 }
      // Another fire: whatever is orange (or mossy, see `pick`) in the picture of the skin takes the variant's colour.
      const other = kind.variants?.[variant]?.fire, fire = { value: new THREE.Color(other ?? 0xffffff) }, turned = { value: other === undefined ? 0 : 1 }, pick = { value: new THREE.Vector3(...(kind.pick || [1, 0, -1.15])) }
      o.material.onBeforeCompile = (shader) => {
        shader.vertexShader = 'varying vec3 vRest;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;')
        Object.assign(shader.uniforms, this.gaze.uniforms, { flash, fire, turned, gone, pick, stony, dusk })
        shader.fragmentShader = 'uniform vec3 flash, fire, pick; uniform float turned, gone, stony, dusk;\n' + LID_VARS + shader.fragmentShader
          // Fading by leaving out dots needs no second way of drawing, so nothing stutters.
          .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (gone > 0. && fract(sin(dot(floor(gl_FragCoord.xy / 2.), vec2(12.9898, 78.233))) * 43758.5453) < gone) discard;')
          .replace('#include <map_fragment>', `#include <map_fragment>
            ${LID_CODE}
            { float hot = clamp(dot(diffuseColor.rgb, pick) * 14., 0., 1.) * turned;
              float light = dot(diffuseColor.rgb, vec3(.35, .5, .15));
              diffuseColor.rgb = mix(diffuseColor.rgb, light * (fire * 2.1 + .1), hot);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .475, .44) * (.16 + 1.5 * sqrt(clamp(light, 0., .3)) * .55), stony * .9);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012, .01, .02) + light * .05, dusk); }`)
          .replace('#include <opaque_fragment>', EYE_CODE + '#include <opaque_fragment>')
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            totalEmissiveRadiance *= 1. - max(lid, lash);
            { float e = max(totalEmissiveRadiance.r, totalEmissiveRadiance.g);
              // Hit, it lights up along its outline and in its own markings: lit evenly it looked like a model without its skin.
              float edge = 1. - abs(dot(normal, normalize(vViewPosition))), own = dot(diffuseColor.rgb, vec3(.35, .5, .15));
              totalEmissiveRadiance = mix(totalEmissiveRadiance, e * fire * 1.6, turned) * (1. - stony * .94) + flash * (.08 + 3.6 * own + 2.4 * edge * edge)
                + dusk * vec3(.42, .33, .85) * (edge * edge * edge * 1.5) * (1. - .7 * stony); }`) // a shadow is a dark shape with a cold light round it
      }
      if (o.material.emissiveMap) o.material.emissive.set(0xffffff)
      this.skins.push({ material: o.material, flash: flash.value })
    })
    const byName = {}
    this.body.traverse((o) => { if (JOINTS.includes(o.name)) byName[o.name] = o })
    this.root.updateMatrixWorld(true)
    // Where every joint is while the creature simply stands: the places in species.js are measured there.
    const toRoot = this.root.matrixWorld.clone().invert()
    this.standing = new Map([this.body, ...Object.values(byName)].map((o) => [o, toRoot.clone().multiply(o.matrixWorld).invert()]))
    this.rig = new Rig(this.body, (n) => byName[n])
    this.motion = kind.floats || kind.upright ? new Swim(this.rig, { mid: kind.mid, raised: kind.raised, stiff: kind.stiff, foot: kind.foot, hops: kind.hops, arms: kind.arms, small: kind.small, aim: AIM[species + (evolved ? '+' : '')] }) : new Motion(this.rig, { leg: kind.leg })
    this.soft = this.motion instanceof Swim ? new Bounce(this.body, { hops: kind.hops, arms: kind.arms, mid: kind.mid }) : null
    this.joints = byName
    this.shadow = shadow
    this.stone = shadow ? 0x15121d : kind.variants?.[variant]?.stone ?? kind.stone
    this.glowColour = new THREE.Color(shadow ? 0xa48cff : kind.variants?.[variant]?.glow ?? kind.glow ?? 0xff8a1e)
    this.signLight = this.glowColour.clone() // the writing in its armour
    // Hides what is still under the floor. Always in place and only moved: switching it on would
    // rebuild the materials and freeze the picture just as the monster climbs out.
    this.floorCut = new THREE.Plane(new THREE.Vector3(0, 1, 0), 10)
    this.makeCore()
    this.makeShade()
    const read = MOUTHS[species + (evolved ? '+' : '')], m = read ? { x: read[0], y: read[1], z: read[2] } : kind.mouth || { x: 0, y: 0.27, z: 0.57 }
    this.lips = this.pin(new THREE.Object3D(), 'head', m.x, m.y, m.z)
    this.bare = kind.hidesCore ? 0.3 : 1
    this.makeEyes()
    this.makeSigns()
    this.anchors = new Map(kind.shape.map((s) => [s, this.pin(new THREE.Object3D(), s.joint, s.x, s.y, s.z)]))
    this.gift = gift ? wearing(this, species + (evolved ? '+' : ''), gift) : null
    this.cutAtFloor(this.root)
    this.plates = {}
    this.broken = []
    this.flash = 0
    this.coreFlash = 0
    this.time = 0
    this.coreSize = 1
    this.tame = kind.small && !wild && !shadow ? 0.36 : 1 // on a gentle friend nobody has to aim at it, and a big flower would hide its mouth
    this.extras = []
    if (kind.wears) this.dress(kind.wears, true, false)
    if (form) this.grow(form, true, wild)
  }

  // Fix something made in the creature's own space onto a joint, so it follows the movement.
  // The place is that of the standing creature, whatever pose it is in just now.
  pin(object, joint, x, y, z) {
    const node = this.joints[joint] || this.body
    const holder = new THREE.Group()
    new THREE.Matrix4().makeTranslation(x, y, z).premultiply(this.standing.get(node)).decompose(holder.position, holder.quaternion, holder.scale)
    node.add(holder)
    holder.add(object)
    return holder
  }

  cutAtFloor(object) { object.traverse((o) => { if (o.material) o.material.clippingPlanes = [this.floorCut] }) }

  // Where a part of the body is right now, in the room.
  partAt(shape, world) {
    const a = this.anchors.get(shape)
    return a && world.worldToLocal(a.getWorldPosition(new THREE.Vector3()))
  }

  // Both eyes where they are now, or nothing for the few without marks.
  looksOut() {
    const { eyeL, eyeR } = this.gaze.uniforms, { head } = this.joints; let out = null
    if (this.gaze.has) this.body.traverse((o) => { const i = o.isSkinnedMesh ? o.skeleton.bones.indexOf(head) : -1; if (i >= 0) out ||= [eyeL, eyeR].map(({ value }) => value.clone().applyMatrix4(o.bindMatrix).applyMatrix4(o.skeleton.boneInverses[i]).applyMatrix4(head.matrixWorld)) })
    return out
  }

  mouth(world) { return world.worldToLocal(this.lips.getWorldPosition(new THREE.Vector3())) }

  makeCore() {
    const c = this.kind.shape.find((s) => s.part === 'core')
    this.coreMaterial = glassy(new THREE.MeshStandardMaterial({ color: this.glowColour.clone().multiplyScalar(0.55), emissive: this.glowColour.clone().lerp(new THREE.Color(0xff2a00), this.glowColour.r > this.glowColour.b ? 0.45 : 0), emissiveIntensity: 0.8, roughness: 0.18, metalness: 0.1, flatShading: true }))
    const group = new THREE.Group()
    const rand = random(5)
    for (let i = 0; i < 7; i++) {
      const h = c.r * (0.9 + rand() * 0.9), shard = new THREE.Mesh(crystal(c.r * (0.2 + rand() * 0.1), h), this.coreMaterial)
      const a = (i / 7) * 6.283
      shard.position.set(Math.cos(a) * c.r * 0.42, 0, Math.sin(a) * c.r * 0.42)
      if (i === 6) shard.position.set(0, h * 0.2, 0)
      shard.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5)
      group.add(shard)
    }
    group.rotation.x = -(this.kind.coreTilt ?? 1.1) // points back and up
    this.core = group
    this.pin(group, this.kind.coreJoint || 'hips', c.x, c.y, c.z)
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: this.glowColour, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }))
    halo.scale.setScalar(c.r * 5)
    group.add(halo)
    this.halo = halo
  }

  // Eyes that can be seen to open and shut from two metres away.
  makeEyes() {
    this.eyes = (this.kind.eyes || []).map(([x, y, z]) => {
      const eye = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: this.glowColour.clone().lerp(new THREE.Color(0xffffff), 0.25), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }))
      eye.renderOrder = 3
      this.pin(eye, 'head', x, y, z)
      return eye
    })
    this.glare = 0.4
  }

  // Signs that circle a gatekeeper, or whatever has grown. They stand still when it does, and burn when it looks.
  makeSigns(S = this.kind.signs) {
    if (!S || this.signs) return
    const each = Array.from({ length: S.count }, (_, i) => {
      const g = new THREE.PlaneGeometry(S.size, S.size), uv = g.attributes.uv, n = i % 12
      for (let k = 0; k < uv.count; k++) uv.setX(k, (n * 42.66 + uv.getX(k) * 42.66) / 512)
      return g.translate(0, (i % 2) * 0.03, S.r).rotateY((i / S.count) * 6.2832)
    })
    this.signs = new THREE.Mesh(mergeGeometries(each), new THREE.MeshBasicMaterial({ map: row(), color: this.glowColour.clone().lerp(new THREE.Color(0xffffff), 0.2), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }))
    this.signs.renderOrder = 2
    this.signs.position.set(0, S.y, S.z || 0)
    this.signs.frustumCulled = false
    this.signsAt = S.y
    this.cutAtFloor(this.signs)
    this.root.add(this.signs)
    this.turning = 0.5
  }

  // Grey and dull, as a statue is: `aim` 1 is stone all through. Goes on also while the time of the body stands still.
  harden(dt, aim) { const s = this.stony; s.value += (aim - s.value) * Math.min(1, dt * (aim > s.value ? 11 : 5)); if (Math.abs(s.value - aim) < 0.01) s.value = aim }

  // The soft dark patch every body has right under it, whatever lamp there is. It is what ties the feet to the floor.
  makeShade() {
    this.shade = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.5), new THREE.MeshBasicMaterial({ map: shadeTexture(), color: 0x000000, transparent: true, opacity: 0, depthWrite: false }))
    this.shade.rotation.x = -Math.PI / 2
    this.shade.position.y = 0.003
    this.shade.renderOrder = -1
    this.root.add(this.shade)
  }

  wearPlates(left) {
    const spots = this.kind.plates
    for (const [name, spot] of Object.entries(spots)) {
      if (!(left[name] > 0)) continue
      const material = stoneMaterial(this.stone, this.signLight)
      material.emissive = this.glowColour.clone()
      material.emissiveIntensity = 0
      const group = new THREE.Group()
      spot.slabs.forEach((s, i) => {
        const slab = new THREE.Mesh(rock(s.r, i * 31 + name.length, s.flat ?? 0.45), material)
        slab.position.set(s.x, s.y, s.z)
        slab.rotation.set(s.rx || 0, s.ry || 0, s.rz || 0)
        casts(slab)
        group.add(slab)
      })
      this.cutAtFloor(group)
      this.plates[name] = { holder: this.pin(group, spot.joint, 0, 0, 0), group, material, full: left[name] }
    }
  }

  // What a grown pet wears: stone, crystals or thorns. They come out of the body within a second unless `at once`.
  // One that fights the player keeps its breakable armour, so nothing else may look like armour there.
  grow(form, atOnce = false, wild = false) {
    const f = this.kind.forms?.[form]
    if (!f || this.form) return
    this.form = form
    this.coreAim = f.core || 1
    if (f.tint) for (const { material } of this.skins) material.color.multiply(new THREE.Color(f.tint))
    this.dress(f, atOnce, wild)
    this.signsGrown = !this.signs
    this.makeSigns(f.signs)
    if (atOnce) this.coreSize = this.coreAim
  }

  // Stone, crystals and thorns that belong to it: { slabs, shards, thorns }, each [joint, x, y, z, radius, height, turn x, turn z].
  // Horns and antlers come in pairs, one to each side: [joint, x, y, z, radius, length, turn x, turn z, curl, drift outwards, ridges].
  dress(f, atOnce, wild) {
    const stone = stoneMaterial(this.stone, this.signLight), thorn = new THREE.MeshStandardMaterial({ color: new THREE.Color(this.stone).multiplyScalar(0.42), roughness: 0.55, flatShading: true })
    const gem = glassy(this.coreMaterial.clone())
    gem.color.multiplyScalar(0.75)
    gem.emissiveIntensity = 0.32
    const put = (list, make) => (list || []).forEach(([joint, x, y, z, r, h, rx, rz], i) => {
      const m = make(r, h, i)
      casts(m)
      m.rotation.set(rx, 0, rz)
      this.pin(m, joint, x, y, z)
      m.scale.setScalar(atOnce ? 1 : 0.001)
      this.extras.push(m)
    })
    put(f.slabs?.filter(([joint]) => !wild || (joint !== 'head' && joint !== 'chest')), (r, flat, i) => new THREE.Mesh(rock(r, i * 17 + 3, flat), stone))
    put(f.shards, (r, h) => new THREE.Mesh(crystal(r, h).translate(0, h * 0.34, 0), gem))
    put(f.thorns, (r, h) => new THREE.Mesh(new THREE.ConeGeometry(r, h, 5).translate(0, h * 0.4, 0), thorn))
    if (f.horns || f.antlers) {
      const tone = new THREE.Color(this.shadow ? this.stone : f.bone ?? this.stone)
      if (f.bone && this.variant && !this.shadow) tone.multiply(new THREE.Color(this.kind.variants[this.variant].tint)).lerp(this.glowColour, 0.18)
      const bone = hornlike(new THREE.MeshStandardMaterial({ color: tone.multiplyScalar(0.6), roughness: 0.5, emissive: this.glowColour.clone(), emissiveIntensity: 1.1 }), this.stony)
      const pairs = (list) => (list || []).flatMap(([joint, x, y, z, r, h, rx, rz, ...bend]) => [1, -1].map((side) => [joint, x * side, y, z, r, h, rx, rz * side, side, bend]))
      for (const [list, make] of [[f.horns, (r, h, side, [curl, out, ridges]) => horn(r, h, curl, out, side, ridges)], [f.antlers, (r, h, side, [curl, out]) => antler(r, h, curl, out, side)]]) {
        const all = pairs(list)
        put(all, (r, h, i) => new THREE.Mesh(make(r, h, all[i][8], all[i][9]), bone))
      }
    }
    for (const m of this.extras) this.cutAtFloor(m)
  }

  // Broken armour comes back: the stones rise from the floor.
  mend(plates) {
    const lost = Object.fromEntries(Object.entries(plates).filter(([name]) => !this.plates[name]))
    const full = Object.values(this.plates)[0]?.full
    this.wearPlates(lost)
    for (const name of Object.keys(lost)) if (this.plates[name]) { this.plates[name].rise = 0.001; if (full) this.plates[name].full = full }
  }

  crack(plates) {
    for (const [name, p] of Object.entries(this.plates)) {
      const left = plates[name] / p.full
      p.material.emissiveIntensity = left < 1 ? 0.35 + (1 - left) * 0.65 : 0
      p.material.color.setHex(this.stone).multiplyScalar(0.42 + left * 0.58)
    }
  }

  // Returns the pieces so the effects can throw them about.
  breakPlate(name) {
    const p = this.plates[name]
    if (!p) return []
    delete this.plates[name]
    const pieces = p.group.children.map((m) => ({ at: m.getWorldPosition(new THREE.Vector3()), geometry: m.geometry }))
    p.holder.removeFromParent()
    this.broken.push(p.holder) // still being copied by the effects; thrown away with the body
    return pieces
  }

  hit(part, strong) {
    this.motion.hit(part === 'core' ? 1 : 0.35)
    this.soft?.hit(part === 'core' ? 1 : 0.35)
    this.gaze.hit()
    if (part === 'core') this.coreFlash = 1
    this.flash = part === 'plate' ? 0.25 : strong ? 1 : 0.6
  }

  update(dt, state, look) {
    this.time += dt
    if (this.sizeAim) this.root.scale.setScalar(this.root.scale.x + (this.sizeAim - this.root.scale.x) * Math.min(1, dt * 2.5))
    this.root.position.set(state.x, state.y || 0, state.z)
    this.shade.position.y = 0.003 - (state.y || 0) / this.root.scale.x // stays on the floor
    this.root.rotation.y = state.yaw
    const statue = state.act === 'creep' && state.phase === 'run' && !state.speed // no breath, no tail
    this.motion.update(statue ? 0 : dt, state, look)
    this.soft?.update(statue ? 0 : dt, state)
    this.gaze.update(dt, state)
    this.flash = Math.max(0, this.flash - dt * 6)
    this.coreFlash = Math.max(0, this.coreFlash - dt * 5)
    const flare = state.act === 'flash' && state.phase === 'warn' ? state.t / state.length : 0
    const calls = state.act === 'storm' && state.phase !== 'open'
    const open = state.act === 'stagger' || state.phase === 'open' || state.act === 'sweep' || state.act === 'mend' || state.phase === 'stare' || (state.act === 'dive' && this.kind.weakAt === 'belly') || calls || flare > 0
    // A hidden weak spot folds away until it is bared.
    this.bare += ((this.kind.hidesCore && !open && !state.calm ? 0.3 : 1) - this.bare) * Math.min(1, dt * 9)
    this.gone.value += ((state.veil ?? (state.act === 'hush' && state.phase !== 'open' ? 0.94 : 0)) - this.gone.value) * Math.min(1, dt * (state.phase === 'open' ? 9 : 4))
    if (this.gone.value < 0.02) this.gone.value = 0 // or a few dots stay open for ever
    const seen = this.gone.value < 0.5
    this.core.visible = seen
    for (const p of Object.values(this.plates)) {
      p.group.visible = seen && !state.unarmed // whoever has not come to fight wears none
      if (p.rise) { p.rise = Math.min(1, p.rise + dt * 2.2); p.group.scale.setScalar(p.rise); if (p.rise === 1) p.rise = 0 }
    }
    if (this.wait && (!this.wait() || (this.waited = (this.waited || 0) + dt) > 1)) this.wait = null // what it grows is still being got ready
    if (this.gift) this.gift.visible = seen
    for (const m of this.extras) { m.visible = seen && !(this.wait && m.scale.x < 1); if (m.visible && m.scale.x < 1) m.scale.setScalar(Math.min(1, m.scale.x + dt * 0.9)) }
    if (this.form) this.coreSize += (this.coreAim - this.coreSize) * Math.min(1, dt * 2)
    const beat = 0.5 + 0.5 * Math.sin(this.time * (open ? 11 : 3.2))
    this.coreMaterial.emissiveIntensity = (state.calm ? 0.25 : 0.45) + beat * (open ? 0.75 : 0.3) + this.coreFlash * 4 + flare * flare * 5
    if (this.signs) {
      const stare = state.phase === 'stare' || state.act === 'gaze', wake = (state.act === 'still' && state.phase === 'warn') || calls || (state.act === 'trace' && state.phase !== 'open'), quiet = state.act === 'sleep' || state.act === 'appear' || state.act === 'dig'
      this.turning += ((statue || stare ? 0 : wake ? 5 : state.calm ? 0.25 : 0.7) - this.turning) * Math.min(1, dt * 6)
      this.signs.rotation.y += this.turning * dt
      this.signs.position.y = this.signsAt + this.motion.now.lift - (this.motion.now.drop || 0) // sinks with the body
      const m = this.signs.material, aim = (quiet ? 0 : statue ? 0.25 : stare || wake ? 1 : state.calm ? 0.35 : 0.65) * (1 - this.stony.value * 0.7) * seen
      m.opacity += (aim - m.opacity) * Math.min(1, dt * 8)
      this.signs.visible = m.opacity > 0.02 && !(this.wait && this.signsGrown)
    }
    if (this.eyes.length) {
      const aim = state.act === 'sleep' || (state.act === 'still' && (state.phase === 'warn' || state.phase === 'blink')) ? 0 : state.phase === 'stare' || state.act === 'gaze' || calls ? 2.4 : statue ? 0.15 : 0.5
      this.glare += (aim - this.glare) * Math.min(1, dt * 14)
      for (const eye of this.eyes) { eye.material.opacity = Math.min(1, this.glare) * (1 - this.stony.value * 0.8) * seen; eye.scale.setScalar(0.05 + this.glare * 0.075) }
    }
    this.halo.material.opacity = (state.calm ? 0.12 : 0.3) + beat * (open ? 0.45 : 0.12) + this.coreFlash * 0.4 + flare * 0.5
    this.core.scale.setScalar(this.tame * this.bare * this.coreSize * (1 + this.coreFlash * 0.35 + flare * flare * 0.9))
    for (const { material, flash } of this.skins) {
      flash.setRGB(this.flash * 0.55, this.flash * 0.42, this.flash * 0.3)
      if (material.emissiveMap) material.emissiveIntensity = (state.act === 'sleep' ? 0.25 : 0.55) + beat * (open ? 0.7 : 0.35)
    }
    const lift = this.motion.now.lift, { mid } = this.kind, floats = this.kind.floats || this.kind.upright
    this.floorCut.constant = floats || lift < -0.02 ? 0 : 10
    // Higher up, the shade under it is fainter and wider.
    const high = floats ? Math.max(0, mid + lift + (state.y || 0)) * this.root.scale.x : Math.abs(lift) * 2.2 + (state.y || 0) * 1.6
    if (floats) this.shade.scale.set(0.9 + high * 0.35, 0.65 + high * 0.25, 1)
    this.shade.material.opacity = (floats ? 0.5 / (1 + high * 1.1) * (lift < -mid ? 0 : 1) : 0.5 * Math.max(0, 1 - high)) * (1 - this.gone.value)
  }

  dispose() {
    this.root.removeFromParent()
    for (const part of [this.root, ...this.broken]) part.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) o.geometry.dispose?.(); o.material?.dispose?.(); o.skeleton?.dispose() })
    this.broken = []
  }
}

let shade = null
function shadeTexture() {
  if (shade) return shade
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  for (let i = 0; i <= 8; i++) r.addColorStop(i / 8, `rgba(255,255,255,${(0.5 + 0.5 * Math.cos((i / 8) * Math.PI)).toFixed(3)})`)
  g.fillStyle = r
  g.fillRect(0, 0, 64, 64)
  return (shade = new THREE.CanvasTexture(c))
}

let glow = null
export function glowTexture() {
  if (glow) return glow
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 64, 64)
  return (glow = new THREE.CanvasTexture(c))
}
