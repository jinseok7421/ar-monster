// A gift a pet wears on its head, a little to one side like a flower behind an ear. Where it sits is looked up on the skin
// itself, once for each body: the nearest place above the brow, and which way the skin faces there.
import * as THREE from 'three'
import { GIFTS } from '../game/box.js'
import { BODIES } from '../game/bodies.js'
import { EVOLVED_BODIES } from '../game/evolved_bodies.js'
import { missileMaterial } from './missiles.js'
import { FLAT, giftShape } from './gifts.js'

const ACROSS = { flute: -0.85, key: -0.75 } // long ones lie across like a hairpin: how far they are turned for that
const known = new Map()
export function seat(beast, key) {
  if (known.has(key)) return known.get(key)
  const body = key.endsWith('+') ? EVOLVED_BODIES[key.slice(0, -1)] : BODIES[key]
  if (!body?.brow) return null
  const [y, z, w] = body.brow, to = new THREE.Vector3(0.55 * w, y + 0.45 * w, z - 0.25 * w), skin = []
  const back = beast.root.matrixWorld.clone().invert(), v = new THREE.Vector3(), n = new THREE.Vector3()
  beast.body.traverse((o) => {
    if (!o.isMesh) return
    const p = o.geometry.attributes.position, turn = back.clone().multiply(o.matrixWorld)
    for (let i = 0; i < p.count; i++) { o.getVertexPosition(i, v).applyMatrix4(turn); if (v.distanceTo(to) < w * 1.6) skin.push(v.clone()) }
  })
  if (!skin.length) { known.set(key, null); return null }
  const at = skin.reduce((a, b) => (b.distanceToSquared(to) < a.distanceToSquared(to) ? b : a)), round = skin.filter((q) => q.distanceTo(at) < w * 0.4)
  // The way out: away from the middle of the skin around it, held between straight up and to the side.
  const mid = round.reduce((s, q) => s.add(q), new THREE.Vector3()).divideScalar(round.length)
  n.set(at.x, 0, 0).add(new THREE.Vector3(0.5, 0.9, 0.35)).add(at.clone().sub(mid).normalize().multiplyScalar(0.5)).normalize()
  const spot = { at, out: n.clone(), size: w }
  known.set(key, spot)
  return spot
}

export function wearing(beast, key, id) {
  const spot = Object.hasOwn(GIFTS, id) && seat(beast, key)
  if (!spot) return null
  const shape = giftShape(id).clone(), box = giftShape(id).boundingBox, span = box.getSize(new THREE.Vector3()), k = Math.min(0.26, Math.max(0.1, spot.size)) / Math.max(span.x, span.y)
  const m = new THREE.Mesh(shape, missileMaterial().clone())
  m.material.color.setScalar(0.72) // small and near the light it would look faded
  shape.translate(0, -box.min.y - span.y * 0.3, -box.min.z)
  m.scale.setScalar(k)
  m.castShadow = true
  const lean = new THREE.Group(); lean.add(m)
  if (ACROSS[id]) { shape.translate(0, span.y * -0.2, 0); lean.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0.2, 0.2, 0.96).normalize()); m.rotation.z = ACROSS[id] }
  else if (FLAT.has(id)) { lean.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0.3, 0.12, 0.95).normalize()); m.rotation.z = -0.45 }
  else lean.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), spot.out)
  beast.pin(lean, 'head', spot.at.x, spot.at.y, spot.at.z)
  m.name = id
  return m
}
