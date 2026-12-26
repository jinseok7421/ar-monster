// Check page: does a virtual object stay put on the floor while the player fights with their body?
import * as THREE from 'three'
import { askMotionPermission, startAR, startDesktop } from './ar-camera.js'
import { makeDummy } from './dummy.js'
import { play, unlockSound } from './sound.js'

const $ = (id) => document.getElementById(id)
const DESKTOP = new URLSearchParams(location.search).has('desktop')

const CORE_HITS = 3
const SIDESTEPS = 3
const STEP_METRES = 0.4
const STEP_SECONDS = 1

const state = {
  step: 'idle', time: 0, tracking: 'NONE',
  coreHits: 0, sidesteps: 0, lookedAway: false,
  // what the result screen reports
  lost: 0, jumps: 0, replaced: 0, frames: 0, frameTime: 0, slowFrames: 0,
  topSpeed: 0, skipped: [], drift: '', sound: '',
}

let world, eye, dummy, reticle, tracer
let steadyFor = 0
let sayTimer = 0
let stepCooldown = 0
const trail = [] // recent {t, x, z} of the phone
const lastPos = new THREE.Vector3()
const ray = new THREE.Raycaster()
const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
const centre = new THREE.Vector2(0, 0)
const v = new THREE.Vector3()
const forward = new THREE.Vector3()

const tasks = {
  scan: ['바닥을 비추고 폰을 천천히 움직여 주세요', () => '무늬가 있는 바닥이 좋아요.'],
  place: ['종이를 바닥에 놓고, 동그라미를 종이에 맞춰 화면을 누르세요', () => '두 걸음쯤 떨어진 곳이 좋아요.'],
  core: ['옆이나 뒤로 돌아가 빨간 약점을 쏘세요', () => `화면을 누르면 발사돼요. ${state.coreHits} / ${CORE_HITS}`],
  side: ['허수아비를 보면서 옆으로 휙 피해 보세요', () => `한 걸음씩 빠르게. ${state.sidesteps} / ${SIDESTEPS}`],
  away: ['뒤를 돌아봤다가 다시 허수아비를 보세요', () => (state.lookedAway ? '이제 다시 돌아오세요.' : '')],
  look: ['허수아비가 아직 종이 위에 있는지 보세요', () => '봤으면 화면을 누르세요.'],
}
const order = ['scan', 'place', 'core', 'side', 'away', 'look']

function go(step) {
  state.step = step
  trail.length = 0
  if (step === 'ask') {
    $('hud').hidden = true
    $('ask').hidden = false
    return
  }
  $('title').textContent = tasks[step][0]
  $('aim').hidden = !['core', 'side', 'away'].includes(step)
  $('again').hidden = step === 'scan' || step === 'place'
  refresh()
}

function next() {
  play('done')
  const i = order.indexOf(state.step)
  go(order[i + 1] || 'ask')
}

function refresh() {
  if (tasks[state.step]) $('detail').textContent = tasks[state.step][1]()
}

function say(text) {
  $('say').textContent = text
  sayTimer = 0.8
}

function buildWorld({ scene, camera, renderer }) {
  world = scene
  eye = camera
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap

  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7f70, 2))
  const sun = new THREE.DirectionalLight(0xffffff, 2.2)
  sun.position.set(1.2, 4, 1.5)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 12 })
  scene.add(sun)

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.4 }))
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  scene.add(ground)

  reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.12, 0.15, 40),
    new THREE.MeshBasicMaterial({ color: 0xffb52e, side: THREE.DoubleSide }))
  reticle.rotation.x = -Math.PI / 2
  reticle.visible = false
  scene.add(reticle)

  dummy = makeDummy()
  dummy.root.visible = false
  scene.add(dummy.root)

  tracer = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
    new THREE.LineBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0 }))
  tracer.frustumCulled = false
  scene.add(tracer)
  lastPos.copy(camera.position)
}

function aimAtFloor() {
  ray.setFromCamera(centre, eye)
  const point = ray.ray.intersectPlane(floor, v)
  if (!point) return null
  const distance = Math.hypot(point.x - eye.position.x, point.z - eye.position.z)
  return distance > 0.4 && distance < 5 ? point : null
}

function place() {
  const point = aimAtFloor()
  if (!point) return say('바닥을 비춰 주세요')
  dummy.root.position.copy(point)
  dummy.root.rotation.y = Math.atan2(eye.position.x - point.x, eye.position.z - point.z)
  dummy.root.visible = true
  play('place')
  next()
}

function shoot() {
  play('shoot')
  ray.setFromCamera(centre, eye)
  const hit = ray.intersectObject(dummy.root, true)[0]
  const end = hit ? hit.point : ray.ray.at(6, new THREE.Vector3())
  const start = new THREE.Vector3(0.08, -0.16, -0.3).applyMatrix4(eye.matrixWorld)
  tracer.geometry.setFromPoints([start, end])
  tracer.material.opacity = 1
  if (!hit) return
  const part = hit.object.userData.part
  dummy.hit(part)
  play(part)
  say({ shield: '막혔어요', body: '맞았어요', core: '약점!' }[part])
  if (part === 'core' && state.step === 'core') {
    state.coreHits++
    refresh()
    if (state.coreHits >= CORE_HITS) next()
  }
}

function tap() {
  if (state.step === 'place') place()
  else if (state.step === 'look') next()
  else if (['core', 'side', 'away'].includes(state.step)) shoot()
}

function measure(dt) {
  const moved = eye.position.distanceTo(lastPos)
  lastPos.copy(eye.position)
  if (dt <= 0 || dt > 0.5) return
  state.frames++
  state.frameTime += dt
  if (dt > 1 / 24) state.slowFrames++
  // Nobody moves a phone this fast: the engine has lost its place and corrected itself.
  if (moved > 0.12 && moved / dt > 5) {
    state.jumps++
    trail.length = 0
  }
}

function watchSidestep(dt) {
  trail.push({ t: state.time, x: eye.position.x, z: eye.position.z })
  while (trail.length && state.time - trail[0].t > STEP_SECONDS) trail.shift()
  stepCooldown -= dt
  eye.getWorldDirection(forward)
  const flat = Math.hypot(forward.x, forward.z) || 1
  const right = { x: -forward.z / flat, z: forward.x / flat }
  for (const past of trail) {
    const side = Math.abs((eye.position.x - past.x) * right.x + (eye.position.z - past.z) * right.z)
    const seconds = state.time - past.t
    if (seconds > 0.15) state.topSpeed = Math.max(state.topSpeed, side / seconds)
    if (side >= STEP_METRES && stepCooldown <= 0) {
      state.sidesteps++
      stepCooldown = 0.5
      trail.length = 0
      say('피했어요')
      refresh()
      if (state.sidesteps >= SIDESTEPS) next()
      return
    }
  }
}

function watchLookAway() {
  eye.getWorldDirection(forward)
  v.copy(dummy.root.position).sub(eye.position)
  const angle = THREE.MathUtils.radToDeg(Math.atan2(v.x, v.z) - Math.atan2(forward.x, forward.z))
  const off = Math.abs(((angle + 540) % 360) - 180)
  if (!state.lookedAway && off > 100) { state.lookedAway = true; refresh() }
  if (state.lookedAway && off < 25) next()
}

function frame(dt) {
  state.time += dt
  if (!['idle', 'scan', 'ask', 'done'].includes(state.step)) measure(dt)
  else lastPos.copy(eye.position)

  if (state.step === 'scan') {
    steadyFor = state.tracking === 'NORMAL' ? steadyFor + dt : 0
    if (steadyFor > 1.2) next()
  }
  reticle.visible = false
  if (state.step === 'place') {
    const point = aimAtFloor()
    if (point) { reticle.visible = true; reticle.position.set(point.x, 0.005, point.z) }
  }
  if (state.step === 'side') watchSidestep(dt)
  if (state.step === 'away') watchLookAway()

  dummy.update(dt, state.time)
  tracer.material.opacity = Math.max(0, tracer.material.opacity - dt * 8)
  if (sayTimer > 0 && (sayTimer -= dt) <= 0) $('say').textContent = ''
}

function onTracking(status) {
  if (state.tracking === 'NORMAL' && status !== 'NORMAL' && !['idle', 'scan', 'done'].includes(state.step)) state.lost++
  state.tracking = status
}

function showResult() {
  state.step = 'done'
  const fps = state.frameTime ? state.frames / state.frameTime : 0
  const slow = state.frames ? (state.slowFrames / state.frames) * 100 : 0
  const rows = [
    ['종이에서 벗어난 정도', state.drift],
    ['소리', state.sound],
    ['위치를 놓친 횟수', `${state.lost}번`],
    ['갑자기 튄 횟수', `${state.jumps}번`],
    ['약점 맞힘 / 옆으로 피함', `${state.coreHits} / ${state.sidesteps}`],
    ['가장 빠른 옆걸음', `초속 ${state.topSpeed.toFixed(1)}m`],
    ['화면 속도', `초당 ${fps.toFixed(0)}장`],
    ['끊긴 화면', `${slow.toFixed(0)}%`],
    ['다시 놓은 횟수', `${state.replaced}번`],
    ['건너뛴 단계', state.skipped.map((s) => ({ scan: '바닥 찾기', place: '놓기', core: '약점', side: '피하기', away: '돌아보기', look: '확인' }[s])).join(', ') || '없음'],
  ]
  $('numbers').replaceChildren(...rows.map(([name, value]) => {
    const tr = document.createElement('tr')
    for (const text of [name, value]) tr.insertCell().textContent = text
    return tr
  }))
  $('result').hidden = false
}

const problems = {
  'motion-denied': '움직임 센서를 허용해야 해요. 페이지를 새로 고친 뒤 다시 눌러 허용해 주세요.',
  'camera-failed': '카메라를 켤 수 없어요. 사파리에서 열었는지, 카메라를 허용했는지 확인해 주세요.',
  'engine-timeout': 'AR 엔진을 받지 못했어요. 인터넷 연결을 확인하고 새로 고쳐 주세요.',
}

function fail(error) {
  console.error(error)
  $('hud').hidden = true
  $('start').hidden = false
  $('go').disabled = false
  $('go').textContent = '다시 시도'
  $('go').onclick = () => location.reload()
  const message = String((error && error.message) || error)
  $('problem').textContent = problems[message] || `문제가 생겼어요: ${message}`
}

async function begin() {
  $('go').disabled = true
  $('go').textContent = '준비 중…'
  try {
    // Both must be asked for inside the tap, before anything is awaited.
    const sound = unlockSound()
    const motion = DESKTOP ? null : askMotionPermission()
    await motion
    sound.catch(() => {})
    const start = DESKTOP ? startDesktop : startAR
    const control = await start($('view'), {
      onReady: (w) => {
        buildWorld(w)
        $('start').hidden = true
        $('hud').hidden = false
        go('scan')
      },
      onFrame: frame,
      onTracking,
      onError: fail,
    })
    window.__check = { state, control, dummy: () => dummy, eye: () => eye }
  } catch (error) {
    fail(error)
  }
}

$('go').onclick = begin
$('view').addEventListener('pointerdown', (e) => { if (e.button === 0) tap() })
$('again').onclick = () => { state.replaced++; state.lookedAway = false; dummy.root.visible = false; go('place') }
$('skip').onclick = () => {
  state.skipped.push(state.step)
  if (state.step === 'place' && !dummy.root.visible) {
    dummy.root.position.set(eye.position.x, 0, eye.position.z - 1.5)
    dummy.root.visible = true
  }
  next()
}
$('ask').onclick = (e) => {
  if (!e.target.dataset.drift) return
  state.drift = e.target.dataset.drift
  $('ask').hidden = true
  $('askSound').hidden = false
}
$('askSound').onclick = (e) => {
  if (!e.target.dataset.sound) return
  state.sound = e.target.dataset.sound
  $('askSound').hidden = true
  showResult()
}
$('retry').onclick = () => location.reload()
