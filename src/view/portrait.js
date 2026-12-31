// Pictures of the monsters for the pages before the camera: a pet in the light and, dark behind it, the one it
// will meet next. They have a small painter of their own. It keeps its things as long as these pages are open,
// as making them ready is the slow part, and is thrown away before the camera needs the room.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { Beast } from './beast.js'
import { bodyKey } from '../game/evolved.js'
import { LIDS } from '../game/lids.js'
import { circle } from './runes.js'

const SIZES = { wide: [1080, 800], face: [240, 240], whole: [300, 300] } // whole: for assets/grown only, painted beforehand (grown.py)
const WINGED = { hanbyeol: 1.05, onsae: 1 } // known by their wings and not by the face
const urls = new Map()
const keyOf = (job) => JSON.stringify([job.view, ...[job.pet, job.foe].map((o) => o && [o.species, o.variant, o.form || null, bodyKey(o), !!o.shadow, o.wears || null])])

function pose(scene, models, one, { x, z, yaw, act }, eye, wild) {
  const beast = new Beast(one.species, models[bodyKey(one)], { variant: one.variant, form: one.form, evolved: one.evolved, wild, shadow: one.shadow, gift: wild ? null : one.wears })
  if (wild) beast.wearPlates(Object.fromEntries(Object.keys(beast.kind.plates).map((name) => [name, 1])))
  scene.add(beast.root)
  const state = { x, z, y: beast.kind.floats || beast.kind.upright ? 0.62 - beast.kind.mid : 0, yaw, speed: 0, act, phase: '', t: 1.5, length: 9, calm: !wild }
  for (let i = 0; i < 45; i++) beast.update(1 / 30, state, eye)
  if (act !== 'sleep') beast.gaze.open()
  beast.shade.visible = false
  beast.stands = { state, eye, wild }
  return beast
}

// Moves the frame to where the bodies are, so that a low bear fills the picture as well as a tall wolf.
function fit(camera, beasts, w, h, room = 1) {
  const box = new THREE.Box2(), v = new THREE.Vector3()
  camera.updateMatrixWorld(true)
  for (const { joints, core } of beasts) for (const o of [...Object.values(joints), core]) {
    o.getWorldPosition(v).project(camera)
    box.expandByPoint(new THREE.Vector2(v.x, v.y))
  }
  box.min.x -= 0.13; box.max.x += 0.13; box.min.y -= 0.1; box.max.y += 0.36 // the skin around the joints, and the ears
  for (const { kind, root } of beasts) if (kind.small) root.traverse((o) => { // round ones reach far beyond their joints, down to the feet
    if (!o.isSkinnedMesh) return
    o.computeBoundingBox()
    for (let i = 0; i < 8; i++) { const b = o.boundingBox; o.localToWorld(v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)).project(camera); box.expandByPoint(new THREE.Vector2(v.x, v.y - 0.12)); box.expandByPoint(new THREE.Vector2(v.x, v.y)) }
  })
  for (const { extras, gift } of beasts) for (const m of gift ? [...extras, gift] : extras) { // horns and crystals reach further than that
    m.geometry.computeBoundingBox()
    const b = m.geometry.boundingBox
    for (let i = 0; i < 8; i++) { m.localToWorld(v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)).project(camera); box.expandByPoint(new THREE.Vector2(v.x, v.y + 0.03)) }
  }
  // The ring of signs whole from top to bottom. To the sides it may fade out like the circle on the floor.
  for (const { signs } of beasts) if (signs?.visible) {
    signs.geometry.computeBoundingBox()
    const b = signs.geometry.boundingBox
    for (let i = 0; i < 8; i++) { signs.localToWorld(v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)).project(camera); box.min.y = Math.min(box.min.y, v.y); box.max.y = Math.max(box.max.y, v.y + 0.02) }
  }
  const middle = box.getCenter(new THREE.Vector2()), size = box.getSize(new THREE.Vector2()), k = Math.max(size.x, size.y) / 2 * room, fw = w / k, fh = h / k
  camera.setViewOffset(fw, fh, ((middle.x + 1) / 2) * fw - w / 2, ((1 - middle.y) / 2) * fh - h / 2, w, h)
}

// Using what the graphics part has not finished yet would stop the whole page until it has, seconds on a slow phone.
async function finished(gl, busy) {
  const sign = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
  gl.flush()
  for (let i = 0; i < 600 && sign && !busy() && gl.getSyncParameter(sign, gl.SYNC_STATUS) !== gl.SIGNALED; i++) await new Promise((ok) => setTimeout(ok, 16))
  gl.deleteSync(sign)
}

// The circle on the floor and the light reach beyond the picture: to the sides it fades out instead of being cut off.
function soften(picture, w, h) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d'), fade = g.createLinearGradient(0, 0, w, 0)
  for (const [at, alpha] of [[0, 0], [0.13, 1], [0.87, 1], [1, 0]]) fade.addColorStop(at, `rgba(0,0,0,${alpha})`)
  g.drawImage(picture, 0, 0)
  g.globalCompositeOperation = 'destination-in'
  g.fillStyle = fade
  g.fillRect(0, 0, w, h)
  return c
}

async function draw({ renderer, environment, beasts }, models, { view, pet, foe }, busy) {
  const [w, h] = SIZES[view]
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(view === 'face' ? 10.5 : 22, w / h, 0.1, 20), made = []
  scene.environment = environment
  scene.environmentIntensity = 0.42
  const key = new THREE.DirectionalLight(0xffe9cf, 3.1), rim = new THREE.DirectionalLight(0xbfd2ff, 6)
  key.position.set(1.6, 2, 2.6); rim.position.set(-1.5, 2.2, -2.6)
  scene.add(key, rim)
  camera.position.set(0, 0.62, 3.1)
  const eye = { x: 0, y: 0.6, z: 3 }
  if (pet) made.push(pose(scene, models, pet, { x: view === 'face' || !foe ? 0 : -0.24, z: 0, yaw: view === 'whole' ? 0.2 : view !== 'face' ? 0.26 : LIDS[bodyKey(pet)] ? 0 : 0.5, act: 'stand' }, eye, false))
  // The fierce ones stand in a dark cave's light; a gentle one is seen by day.
  if (made[0]?.kind.small) { scene.environmentIntensity = 0.62; key.intensity = 3.1; key.color.set(0xfff3e2); key.position.set(0.9, 1.7, 3.2); rim.intensity = 3.6 }
  if (foe) {
    const beast = pose(scene, models, foe, pet ? { x: 0.62, z: -1.25, yaw: -0.4, act: 'stand' } : { x: 0, z: 0, yaw: -0.35, act: 'stand' }, eye, true)
    // Only its edges and its fire are seen.
    beast.root.traverse((o) => { if (o.material?.isMeshStandardMaterial && o.material !== beast.coreMaterial) o.material.color.multiplyScalar(0.16) })
    made.push(beast)
  }
  if (view === 'wide') { // each stands in the circle it was called through
    for (const [one, x, z] of [pet && [pet, foe ? -0.24 : 0, 0], foe && (pet ? [foe, 0.62, -1.25] : [foe, 0, 0])].filter(Boolean)) {
      if (made[one === pet ? 0 : made.length - 1].kind.small) continue // it sits too low under the gentle ones, a loose piece of a line
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9).rotateX(-Math.PI / 2).rotateY(0.3), new THREE.MeshBasicMaterial({ map: circle(), color: made[one === pet ? 0 : made.length - 1].glowColour.clone().lerp(new THREE.Color(0xffffff), 0.15), transparent: true, opacity: one === pet ? 0.75 : 0.5, depthWrite: false }))
      m.position.set(x, 0.002, z); scene.add(m)
    }
  }
  scene.updateMatrixWorld(true)
  if (view !== 'wide') for (const { signs } of made) if (signs) signs.visible = false // they would run across the face
  const skull = view === 'face' && made[0].kind.face && made[0].kind.shape.find((q) => q.part === 'body' && q.joint === 'head')
  const whole = made[0].kind.whole || (pet && WINGED[bodyKey(pet)])
  if (view === 'face' && whole) { // all of it: known by its wings, not by its face
    const box = new THREE.Box3().setFromObject(made[0].root), c = box.getCenter(new THREE.Vector3()); camera.position.set(c.x - 0.5, c.y + 1, 3.1); camera.lookAt(c); fit(camera, made, w, h, 1.28 * whole)
  } else if (skull) { // heads of every size: nearer to the middle of the head than to the nose, and as wide as it needs
    const at = made[0].partAt(skull, scene), mouth = made[0].mouth(scene)
    camera.fov *= Math.min(1.6, Math.max(1.05, skull.r / 0.095)); camera.updateProjectionMatrix()
    camera.lookAt(new THREE.Vector3(at.x, at.y, at.z).lerp(mouth, 0.4))
  } else if (view === 'face') camera.lookAt(made[0].mouth(scene).add(new THREE.Vector3(-0.02, 0.07, 0)))
  else { camera.lookAt(pet && foe ? 0.06 : 0, 0.42, 0); fit(camera, made, w, h, made[0].kind.small ? 1.08 : 1) } // room to hop
  const eyes = view === 'face' && !whole && made[0].looksOut()
  if (eyes) { // crowns and hats may be cut, the eyes never
    camera.updateMatrixWorld(true)
    const [a, b] = eyes.map((e) => e.project(camera)), wide = Math.abs(a.x - b.x), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2
    const king = made[0].kind.king, k = Math.max(king ? 1.75 : 1, wide / 0.7), to = (v, lo, hi) => v - Math.min(hi, Math.max(lo, v / k)) * k, fw = w / k, fh = h / k
    camera.setViewOffset(fw, fh, ((to(x, -0.06, 0.06) + 1) / 2) * fw - w / 2, ((1 - to(y, king ? -0.36 : -0.2, king ? -0.3 : 0.2)) / 2) * fh - h / 2, w, h)
  }
  beasts.push(...made)
  const gl = renderer.getContext(), known = renderer.info.programs.length
  renderer.compile(scene, camera)
  // Only when there is something to wait for: asked after no work at all, Safari's engine answers five seconds late.
  if (renderer.info.programs.length > known) await finished(gl, busy)
  if (busy()) return null
  renderer.setSize(w, h, false)
  renderer.render(scene, camera)
  if (view === 'wide') lives.set(keyOf({ view, pet, foe }), { scene, camera, made, w, h })
  await finished(gl, busy)
  if (busy() || gl.isContextLost()) return null // the phone took the memory back: better no picture than an empty one for good
  return new Promise((ok) => (view === 'wide' ? soften(renderer.domElement, w, h) : renderer.domElement).toBlob((b) => ok(b && URL.createObjectURL(b))))
}

let painter = null, turn = Promise.resolve(), drawing = false
const lives = new Map() // the scenes of the wide pictures, as long as the painter is there

// ---- the picture comes alive ---------------------------------------------------
// It breathes, blinks and now and then does something; touched, it is glad. `put` is given the canvas and answers whether it is still
// wanted. Where a frame takes too long the still picture stays: nobody should wait for a page because of this.
const WHIMS = [['happy', 1.4], ['sing', 1.8], ['stroked', 1.6]]
function live(life, job, busy) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return
  const owner = painter, { scene, camera, made, w, h } = life, canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = canvas.getContext('2d')
  const each = made.map((beast) => ({ beast, ...beast.stands, left: 0, wait: 1.2 + Math.random() * 2 }))
  let last = 0, frames = 0, took = 0, shown = false, turnOf = 0
  const act = (one, name, length) => { Object.assign(one.state, { act: name, t: 0, length }); one.left = length }
  const own = each.find((o) => !o.wild)
  if (own) canvas.onclick = () => { const [name, length] = WHIMS[[0, 2, 1][turnOf++ % 3]]; act(own, name, length); own.wait = 3; job.touched?.(own.beast.kind) }
  const tick = (now) => {
    if (painter !== owner || busy() || job.gone?.()) return canvas.remove()
    requestAnimationFrame(tick)
    if (drawing || now - last < 30 || (shown && !canvas.offsetWidth)) return // no room for it on a phone lying down, others are being painted, or thirty pictures a second are enough
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.03)
    if (last && !shown) took = Math.max(took * 0.7, now - last)
    last = now
    for (const one of each) {
      one.state.t += dt
      if (one.left > 0) { if ((one.left -= dt) <= 0) { act(one, 'stand', 9); one.left = 0 } }
      else if ((one.wait -= dt) <= 0) { one.wait = 3 + Math.random() * 4; if (one.wild) act(one, 'taunt', 1); else act(one, ...WHIMS[Math.floor(Math.random() * WHIMS.length)]) }
      one.beast.update(dt, one.state, one.eye)
    }
    const { renderer } = owner
    if (renderer.domElement.width !== w || renderer.domElement.height !== h) renderer.setSize(w, h, false)
    renderer.render(scene, camera)
    g.clearRect(0, 0, w, h); g.drawImage(renderer.domElement, 0, 0)
    if (++frames === 8 && !shown) { if (took > 70 && !globalThis.patient) { painter === owner && (last = Infinity); job.gone = () => true; return } shown = true; job.alive(canvas) }
  }
  requestAnimationFrame(tick)
}

function open() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  const maker = new THREE.PMREMGenerator(renderer), environment = maker.fromScene(new RoomEnvironment(), 0.04).texture
  maker.dispose()
  return { renderer, environment, beasts: [] }
}

// Must be called before the camera starts: a phone gives a page only little memory for pictures.
// The answer comes when everything is really gone.
export function putAway() {
  if (!painter) return turn
  const { renderer, environment, beasts } = painter
  painter = null
  lives.clear()
  return turn = turn.then(() => { // the picture on the easel is given up first
    for (const beast of beasts) beast.dispose()
    environment.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  })
}

// jobs: [{view, pet, foe, show(url)}]. Draws what is not known yet, one after another, letting the page breathe.
export function paint(models, jobs, busy) {
  const missing = jobs.filter((job) => { const url = urls.get(keyOf(job)); if (url) job.show(url); return !url || (job.alive && painter && lives.has(keyOf(job))) })
  turn = turn.then(async () => {
    try {
      for (const job of missing) {
        if (busy()) return
        if (job.gone?.()) continue // the page it was for has been left
        if (painter?.renderer.getContext().isContextLost()) { for (const b of painter.beasts) b.dispose(); painter = null; lives.clear() }
        drawing = true
        const url = urls.get(keyOf(job)) || await draw(painter ||= open(), models, job, busy)
        if (url) { urls.set(keyOf(job), url); job.show(url) }
        drawing = false
        if (url && job.alive && !job.gone?.() && lives.has(keyOf(job))) live(lives.get(keyOf(job)), job, busy)
        await new Promise((ok) => setTimeout(ok))
      }
    } catch (err) { drawing = false; if (!busy()) console.warn('portrait', err) } // the page does without
  })
  return turn
}
