// Where the player's eye is. The game only sees {scene, camera, renderer} and a frame tick,
// so the AR engine can be swapped, and the game can be tested on a PC without a phone.
import * as THREE from 'three'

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

function fit(canvas) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  const box = canvas.getBoundingClientRect()
  const w = Math.round(box.width * ratio)
  const h = Math.round(box.height * ratio)
  if (canvas.width !== w) canvas.width = w
  if (canvas.height !== h) canvas.height = h
}

export async function startAR(canvas, { onReady, onFrame, onTracking, onError }) {
  const XR8 = await engine()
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
      onUpdate: () => {
        const now = performance.now()
        const dt = last ? (now - last) / 1000 : 0
        last = now
        onFrame(dt)
      },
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

// PC stand-in: WASD to walk, right-drag to look, click to tap.
export async function startDesktop(canvas, { onReady, onFrame, onTracking }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x8d9296)
  scene.add(new THREE.GridHelper(10, 20, 0x5b6064, 0x74797d))
  const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 100)
  camera.rotation.order = 'YXZ'
  camera.position.set(0, VIEW_HEIGHT, 0)
  const size = () => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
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
  let last = 0
  renderer.setAnimationLoop((now) => {
    const dt = last ? (now - last) / 1000 : 0
    last = now
    const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0)
    const r = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0)
    const yaw = camera.rotation.y
    camera.position.x += (r * Math.cos(yaw) - f * Math.sin(yaw)) * 1.6 * dt
    camera.position.z += (-r * Math.sin(yaw) - f * Math.cos(yaw)) * 1.6 * dt
    camera.updateMatrixWorld()
    onFrame(dt)
    renderer.render(scene, camera)
  })
  return { recenter: () => { camera.position.set(0, VIEW_HEIGHT, 0) }, camera }
}
