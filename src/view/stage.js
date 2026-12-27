// The room: everything of the game hangs under `world`, never on the camera, so that a jump of
// the tracking can be cancelled by moving one group.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

const ASIDE = 31 // a layer that nothing is seen on

export class Stage {
  constructor({ scene, camera, renderer }, light = 0) {
    Object.assign(this, { scene, camera, renderer })
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.localClippingEnabled = true
    renderer.outputColorSpace = THREE.SRGBColorSpace

    const maker = new THREE.PMREMGenerator(renderer)
    scene.environment = maker.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environmentIntensity = 0.55
    maker.dispose()

    this.world = new THREE.Group()
    scene.add(this.world)
    this.sky = new THREE.HemisphereLight(0xffffff, 0x8a7a68, 0.9)
    this.world.add(this.sky)
    this.sun = new THREE.DirectionalLight(0xfff4e2, 2.4)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.setScalar(light ? 512 : 1024)
    this.sun.shadow.bias = -0.0008
    this.sun.shadow.normalBias = 0.02
    this.sun.shadow.radius = 3
    Object.assign(this.sun.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.8, near: 0.5, far: 8 })
    this.world.add(this.sun, this.sun.target)

    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.ShadowMaterial({ opacity: 0.36 }))
    this.floor.rotation.x = -Math.PI / 2
    this.floor.receiveShadow = true
    this.world.add(this.floor)

    // How bright the player's own room is, and the colour of its light; see light.js.
    this.strength = 1
    this.colour = new THREE.Color(1, 1, 1)
    this.lamps = null

    this.queue = []
    this.known = new WeakSet()
    for (const light of [this.sky, this.sun]) light.layers.enable(ASIDE)
    scene.onBeforeRender = () => this.warm()

    this.aim = new THREE.Vector3()
    this.eye = new THREE.Vector3()
  }

  // Keep the game's room under the player however the tracking jumps.
  follow(body) { this.world.position.set(body.shift.x, 0, body.shift.z) }

  lit(lamps) { this.lamps = lamps }

  // Whatever the graphics chip meets for the first time stops the picture: its program is built, its pictures and points are sent.
  // At the moment a monster appears that can cost the phone its place. So all that hangs in the room, seen or not, is drawn once
  // beforehand onto no part of the screen, a few things with every picture. (renderer.compile() builds other programs than those
  // that are used in the end, as it knows nothing of what is cut off at the floor.)
  ready(first = []) {
    const { renderer, scene, camera } = this
    if (renderer.xr.isPresenting) return renderer.compile(scene, camera) // draws to a picture of its own
    for (const root of [...first, this.world]) root.traverse((o) => { if (o.material && !this.known.has(o)) { this.known.add(o); this.queue.push(o) } })
  }

  warm() {
    const { queue, renderer, scene, camera } = this
    if (this.warming || !queue.length) return
    this.warming = true
    const until = performance.now() + 5, { mask } = camera.layers, cut = renderer.getScissor(new THREE.Vector4()), cutting = renderer.getScissorTest(), { autoClear } = renderer
    renderer.autoClear = false
    renderer.setScissor(0, 0, 0, 0)
    renderer.setScissorTest(true)
    camera.layers.set(ASIDE)
    try {
      do {
        const o = queue.shift(), hidden = [], { frustumCulled } = o
        let top = o
        for (let p = o; p; p = p.parent) top = p
        if (top !== scene) continue // gone already
        for (let p = o; p; p = p.parent) if (!p.visible) { p.visible = true; hidden.push(p) }
        o.frustumCulled = false
        o.layers.enable(ASIDE)
        try { renderer.render(scene, camera) } finally { o.layers.disable(ASIDE); o.frustumCulled = frustumCulled; for (const p of hidden) p.visible = false }
      } while (queue.length && performance.now() < until)
    } catch (error) { console.warn('warm', error); queue.length = 0; renderer.setRenderTarget(null) } // only a head start: the game goes on without it
    camera.layers.mask = mask
    renderer.setScissor(cut)
    renderer.setScissorTest(cutting)
    renderer.autoClear = autoClear
    this.warming = false
  }

  // Glides to the light of the room, a little every frame.
  dim(dt) {
    if (!this.lamps) return
    const k = Math.min(1, dt * 3), { strength, colour } = this.lamps
    if (Math.abs(strength - this.strength) < 0.002 && Math.abs(colour[0] - this.colour.r) < 0.002 && Math.abs(colour[2] - this.colour.b) < 0.002) return
    this.strength += (strength - this.strength) * k
    this.colour.r += (colour[0] - this.colour.r) * k; this.colour.g += (colour[1] - this.colour.g) * k; this.colour.b += (colour[2] - this.colour.b) * k
    this.scene.environmentIntensity = 0.55 * this.strength
    this.sky.intensity = 0.9 * this.strength
    this.sky.color.copy(this.colour)
    this.sky.groundColor.setHex(0x8a7a68).multiply(this.colour)
    this.sun.intensity = 2.4 * this.strength ** 1.25 // dim rooms are soft ones
    this.sun.color.setHex(0xfff4e2).multiply(this.colour)
  }

  lightAt(p) {
    this.sun.target.position.set(p.x, 0.3, p.z)
    this.sun.position.set(p.x + 0.9, 4, p.z + 1.3)
  }

  // Where the phone is in the engine's space.
  phone() { return this.camera.getWorldPosition(this.eye) }

  // Direction the player looks in; same in the room, as the room is only shifted.
  look() { return this.camera.getWorldDirection(this.aim) }

  // How far the phone is tilted to the side, clockwise as the player sees it; the same however far it looks up or down.
  roll() { const e = this.camera.matrixWorld.elements; return Math.asin(Math.min(1, Math.max(-1, -e[1] / (Math.hypot(e[0], e[1], e[2]) || 1)))) }

  // Where the middle of the screen meets the floor, in the room.
  floorAhead(body) {
    const d = this.look()
    if (d.y > -0.12) return null
    const t = body.y / -d.y
    return { x: body.x + d.x * t, z: body.z + d.z * t, distance: Math.hypot(d.x, d.z) * t }
  }

  // The line from the eye through a point of the page, as a direction in the room.
  through(clientX, clientY) {
    const { camera } = this, box = this.renderer.domElement.getBoundingClientRect()
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert() // the AR engine sets only the first of the two
    const v = new THREE.Vector3(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2, 0.5)
    return v.unproject(camera).sub(this.phone()).normalize()
  }

  // Screen position of a point in the room: -1..1, and whether it is in view.
  onScreen(p, y = 0.4) {
    const v = new THREE.Vector3(p.x + this.world.position.x, y, p.z + this.world.position.z).project(this.camera)
    return { x: v.x, y: v.y, behind: v.z > 1, inside: v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.1 }
  }
}
