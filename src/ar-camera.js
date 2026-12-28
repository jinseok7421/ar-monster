// Where the player's eye is. The game only sees {scene, camera, renderer} and a frame tick,
// so the AR engine can be swapped, and the game can be tested on a PC without a phone.
import * as THREE from 'three'
import { tell } from './app.js'

window.THREE = THREE // the AR engine looks for it here

export const VIEW_HEIGHT = 1.4 // metres; how high a standing player holds the phone

export function askMotionPermission() {
  const asks = [window.DeviceMotionEvent, window.DeviceOrientationEvent]
    .filter((e) => e && e.requestPermission)
    .map((e) => e.requestPermission())
  return Promise.all(asks).then((answers) => {
    if (answers.some((a) => a !== 'granted')) throw new Error('motion-denied')
  })
}

function engine() {
  if (window.XR8) return Promise.resolve(window.XR8)
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('engine-timeout')), 45000)
    window.addEventListener('xrloaded', () => { clearTimeout(timer); resolve(window.XR8) }, { once: true })
  })
}

// Fewer pixels for a phone that could not keep up last time. Chosen before the start, never changed on the way.
export const FINE = [2, 1.5, 1.15]
let finest = FINE[0]
export function setFineness(light) { finest = FINE[light] || FINE[0] }

function fit(canvas) {
  const ratio = Math.min(window.devicePixelRatio || 1, finest)
  const box = canvas.getBoundingClientRect()
  const w = Math.round(box.width * ratio)
  const h = Math.round(box.height * ratio)
  if (canvas.width !== w) canvas.width = w
  if (canvas.height !== h) canvas.height = h
}

export async function startAR(canvas, { onReady, onFrame, onTracking, onError, onStep, onPicture, onDrawn }) {
  onStep('engine')
  const XR8 = await engine()
  onStep('camera')
  // 'responsive' starts at once and takes VIEW_HEIGHT as the real height, so distances are
  // close to metres. 'absolute' measures them but needs a calibration movement first.
  const scale = new URLSearchParams(location.search).get('scale') === 'absolute' ? 'absolute' : 'responsive'
  XR8.XrController.configure({ disableWorldTracking: false, scale })
  fit(canvas)
  window.addEventListener('resize', () => fit(canvas))

  let last = 0
  XR8.addCameraPipelineModules([
    XR8.GlTextureRenderer.pipelineModule(),
    XR8.Threejs.pipelineModule(),
    XR8.XrController.pipelineModule(),
    // A copy of the camera picture 32 points long, to see how bright the room is. The slowest phones do without.
    ...(XR8.CameraPixelArray && finest > FINE.at(-1) ? [XR8.CameraPixelArray.pipelineModule({ maxDimension: 32 })] : []),
    {
      name: 'armonster',
      onStart: () => {
        fit(canvas)
        const world = XR8.Threejs.xrScene()
        world.camera.position.set(0, VIEW_HEIGHT, 0)
        onReady(world)
        XR8.XrController.updateCameraProjectionMatrix({
          origin: world.camera.position, facing: world.camera.quaternion,
        })
      },
      onUpdate: ({ processGpuResult }) => {
        const now = performance.now()
        const dt = last ? (now - last) / 1000 : 0
        last = now
        const { pixels } = processGpuResult?.camerapixelarray || {}
        if (pixels) onPicture(pixels, dt)
        onFrame(dt)
      },
      onRender: () => onDrawn(canvas), // last in the row: the camera and the monsters are both in the picture now
      onCameraStatusChange: ({ status }) => { if (status === 'failed') onError(new Error('camera-failed')) },
      onException: (error) => onError(error),
      listeners: [{
        event: 'reality.trackingstatus',
        process: ({ detail }) => onTracking(detail.status, detail.reason),
      }],
    },
  ])
  XR8.run({ canvas, allowedDevices: XR8.XrConfig.device().ANY })
  return { recenter: () => XR8.XrController.recenter() }
}

// ---- the phone's own AR, where the browser offers it (WebXR): Android Chrome, or an iPhone app clip ----

export async function hasWebXR() {
  try { return !!navigator.xr && await navigator.xr.isSessionSupported('immersive-ar') } catch { return false }
}

export async function startXR(canvas, { onReady, onFrame, onTracking, onError }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.xr.enabled = true
  renderer.xr.setFramebufferScaleFactor(finest / FINE[0])
  const session = await navigator.xr.requestSession('immersive-ar', {
    optionalFeatures: ['local-floor', 'hit-test', 'dom-overlay'], domOverlay: { root: document.body },
  })
  document.documentElement.classList.add('xr') // lets the camera picture show through the page
  const spaces = await Promise.allSettled(['local-floor', 'local'].map((s) => session.requestReferenceSpace(s)))
  const hasFloor = spaces[0].status === 'fulfilled'
  renderer.xr.setReferenceSpaceType(hasFloor ? 'local-floor' : 'local')
  await renderer.xr.setSession(session)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.05, 100)
  const rig = new THREE.Group() // lifts or lowers everything so that the real floor is at 0
  rig.position.y = hasFloor ? 0 : VIEW_HEIGHT
  rig.add(camera)
  scene.add(rig)

  let hits = null
  try { hits = await session.requestHitTestSource({ space: await session.requestReferenceSpace('viewer') }) } catch { /* no floor search here: trust the given floor */ }
  const levels = []
  const up = new THREE.Matrix4()

  session.addEventListener('end', () => { document.documentElement.classList.remove('xr'); onError(new Error('session-ended')) })
  onReady({ scene, camera, renderer })
  let last = 0, state = ''
  renderer.setAnimationLoop((now, frame) => {
    if (!frame) return // the page's own ticks keep coming beside the session's; they know no place
    const dt = last ? (now - last) / 1000 : 0
    last = now
    const space = renderer.xr.getReferenceSpace()
    const pose = frame && space && frame.getViewerPose(space)
    if (pose) {
      const { position: p, orientation: q } = pose.transform
      camera.position.set(p.x, p.y, p.z)
      camera.quaternion.set(q.x, q.y, q.z, q.w)
      if (hits) for (const h of frame.getHitTestResults(hits)) {
        const at = h.getPose(space)
        if (!at) continue
        up.fromArray(at.transform.matrix)
        const flat = up.elements[5] > 0.94, below = p.y - at.transform.position.y
        if (flat && below > 0.6 && below < 2.3) { levels.push(at.transform.position.y); if (levels.length > 40) levels.shift() }
      }
      // The lowest level seen several times is the floor; a table top is higher.
      if (levels.length >= 8) rig.position.y = -[...levels].sort((a, b) => a - b)[Math.floor(levels.length * 0.2)]
    }
    const next = pose && !pose.emulatedPosition && (!hits || hasFloor || levels.length >= 8) ? 'NORMAL' : 'LIMITED'
    if (next !== state) onTracking(state = next, 'WEBXR')
    rig.updateMatrixWorld(true)
    onFrame(dt)
    renderer.render(scene, camera)
  })
  return { end: () => session.end() }
}

// ---- the iPhone app: the phone's own AR, the camera picture under this page ----

// Light that only adds to the picture must not cover the camera behind it. three.js counts such light as a covering
// layer, which draws dark squares round every spark as soon as the background is clear.
export function clearLight(gl) {
  const { ONE, ZERO } = gl, apart = gl.blendFuncSeparate.bind(gl), both = gl.blendFunc.bind(gl)
  gl.blendFuncSeparate = (a, b, c, d) => (b === ONE ? apart(a, b, ZERO, ONE) : apart(a, b, c, d))
  gl.blendFunc = (a, b) => (b === ONE ? apart(a, b, ZERO, ONE) : both(a, b))
}

// The lowest level seen several times is the floor; a table top is higher.
const lowest = (levels) => [...levels].sort((a, b) => a - b)[Math.floor(levels.length * 0.2)]

export async function startNative(canvas, { onReady, onFrame, onTracking, onError, onPicture, onDrawn, onStep }) {
  onStep('camera')
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  clearLight(renderer.getContext())
  renderer.setClearColor(0, 0)
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.05, 100), rig = new THREE.Group()
  rig.position.y = VIEW_HEIGHT
  rig.add(camera)
  scene.add(rig)
  const size = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, finest)); renderer.setSize(innerWidth, innerHeight, false) }
  size()
  addEventListener('resize', size)

  const levels = [], pose = new THREE.Matrix4(), flat = new THREE.Vector3()
  let last = 0, unlit = 1, state = '', found = false, sought = 0, ready = false
  // The app may show the camera's picture only when the monster drawn for it has been handed over to the screen: right
  // after this frame, or with the next one at the latest.
  const after = new MessageChannel()
  let told = 0
  const say = (n) => { if (n > told) tell('drawn', { n: told = n }) }
  after.port1.onmessage = ({ data }) => say(data)
  window.__room = {
    fail: (why) => onError(new Error(why)),
    // The phone put something in front of the app, or took it away again. The page itself is never hidden by that.
    aside: () => document.dispatchEvent(new Event('visibilitychange')),
    // One picture of the camera: its number, when it was taken, where the phone was, how it sees, whether the place is sure,
    // at which heights something flat was seen, and now and then the colour of the room.
    see(n, time, from, view, sure, seen, light, anew = false) {
      if (!ready) return tell('drawn', { n })
      const dt = last ? Math.max(0, time - last) : 0
      last = time
      pose.fromArray(from).decompose(camera.position, camera.quaternion, flat)
      camera.projectionMatrix.fromArray(view)
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
      if (anew) { levels.length = 0; found = false; sought = 0 } // the phone gave up on the old room and began another
      for (const y of seen) { const below = camera.position.y - y; if (below > 0.6 && below < 2.3) { levels.push(y); if (levels.length > 40) levels.shift() } }
      if (levels.length >= 8) { rig.position.y = -lowest(levels); found = true }
      // A floor without any pattern may never be found. Then the height of a standing player has to do.
      else if (!found && sure && (sought += dt) > 9) { rig.position.y = VIEW_HEIGHT - camera.position.y; found = true }
      const next = sure && found ? 'NORMAL' : 'LIMITED'
      if (next !== state) onTracking(state = next, 'APP')
      rig.updateMatrixWorld(true)
      unlit += dt // the colour comes with every fifteenth picture only
      if (light) { onPicture(light.map((v) => v * 255).concat(255), unlit); unlit = 0 }
      onFrame(dt)
      renderer.render(scene, camera)
      onDrawn(canvas, () => tell('still', { n }).then((jpeg) => { const i = new Image(); i.src = `data:image/jpeg;base64,${jpeg}`; return i.decode().then(() => i) }))
      requestAnimationFrame(() => { after.port2.postMessage(n); requestAnimationFrame(() => say(n)) })
    },
  }
  await tell('camera').catch((why) => { throw new Error(String(why?.message || why).match(/camera-denied|no-ar/)?.[0] || 'camera-failed') })
  document.documentElement.classList.add('app')
  onReady({ scene, camera, renderer })
  ready = true
}

// PC stand-in: WASD to walk, right-drag to look, click to tap; C crouches, space lifts the phone, Q and E tilt it.
export async function startDesktop(canvas, { onReady, onFrame, onTracking, onDrawn }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x8d9296)
  scene.add(new THREE.GridHelper(10, 20, 0x5b6064, 0x74797d))
  const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 100)
  camera.rotation.order = 'YXZ'
  camera.position.set(0, VIEW_HEIGHT, 0)
  const size = () => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, finest))
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  size()
  addEventListener('resize', size)
  const keys = new Set()
  addEventListener('keydown', (e) => keys.add(e.code))
  addEventListener('keyup', (e) => keys.delete(e.code))
  addEventListener('contextmenu', (e) => e.preventDefault())
  addEventListener('pointermove', (e) => {
    if (!(e.buttons & 2)) return
    camera.rotation.y -= e.movementX * 0.004
    camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x - e.movementY * 0.004, -1.4, 1.4)
  })
  onReady({ scene, camera, renderer })
  onTracking('NORMAL', 'DESKTOP')
  let last = 0, low = false, tilted = false // the tests put the camera where they want it: nothing is moved until a key asks for it
  renderer.setAnimationLoop((now) => {
    const dt = last ? (now - last) / 1000 : 0
    last = now
    const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0)
    const r = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0)
    const yaw = camera.rotation.y
    camera.position.x += (r * Math.cos(yaw) - f * Math.sin(yaw)) * 1.6 * dt
    camera.position.z += (-r * Math.sin(yaw) - f * Math.cos(yaw)) * 1.6 * dt
    const near = (now, to, speed) => now + THREE.MathUtils.clamp(to - now, -speed * dt, speed * dt)
    if (keys.has('KeyC') || keys.has('Space') || low) { low = !!(keys.has('KeyC') || keys.has('Space')) || Math.abs(camera.position.y - VIEW_HEIGHT) > 0.005; camera.position.y = near(camera.position.y, keys.has('KeyC') ? VIEW_HEIGHT - 0.4 : keys.has('Space') ? VIEW_HEIGHT + 0.3 : VIEW_HEIGHT, 1.6) }
    const lean = (keys.has('KeyQ') ? 1 : 0) - (keys.has('KeyE') ? 1 : 0)
    if (lean || tilted) { camera.rotation.z = near(camera.rotation.z, lean * 0.7, 3.2); tilted = !!lean || Math.abs(camera.rotation.z) > 0.005 }
    camera.updateMatrixWorld()
    onFrame(dt)
    renderer.render(scene, camera)
    onDrawn(canvas)
  })
  return { recenter: () => { camera.position.set(0, VIEW_HEIGHT, 0) }, camera }
}
