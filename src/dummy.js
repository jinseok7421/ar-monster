// Training dummy for the check page: a shield in front, a glowing weak spot on the back.
import * as THREE from 'three'

export function makeDummy() {
  const root = new THREE.Group()
  const add = (part, geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    mesh.userData.part = part
    root.add(mesh)
    return mesh
  }
  const wood = new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.9 })
  const cloth = new THREE.MeshStandardMaterial({ color: 0xb79a6a, roughness: 1 })
  const metal = new THREE.MeshStandardMaterial({ color: 0x8c969e, roughness: 0.45, metalness: 0.35 })
  const glow = new THREE.MeshStandardMaterial({ color: 0xff3a1f, emissive: 0xff2a10, emissiveIntensity: 1.4 })

  add('body', new THREE.CylinderGeometry(0.17, 0.2, 0.05, 24), wood, 0, 0.025, 0)
  add('body', new THREE.CylinderGeometry(0.035, 0.035, 0.5, 12), wood, 0, 0.28, 0)
  add('body', new THREE.CapsuleGeometry(0.14, 0.26, 8, 20), cloth, 0, 0.62, 0)
  add('body', new THREE.SphereGeometry(0.1, 24, 16), cloth, 0, 0.98, 0)
  add('body', new THREE.CylinderGeometry(0.025, 0.025, 0.62, 10), wood, 0, 0.74, 0).rotation.z = Math.PI / 2
  const shield = add('shield', new THREE.CylinderGeometry(0.24, 0.24, 0.03, 32), metal, 0, 0.62, 0.2)
  shield.rotation.x = Math.PI / 2
  add('shield', new THREE.SphereGeometry(0.06, 20, 12), metal, 0, 0.62, 0.215)
  const core = add('core', new THREE.SphereGeometry(0.085, 24, 16), glow, 0, 0.64, -0.14)

  let flash = 0
  let wobble = 0
  return {
    root,
    hit(part) { wobble = 1; if (part === 'core') flash = 1 },
    update(dt, time) {
      flash = Math.max(0, flash - dt * 4)
      wobble = Math.max(0, wobble - dt * 2.5)
      glow.emissiveIntensity = 1.2 + Math.sin(time * 4) * 0.3 + flash * 4
      core.scale.setScalar(1 + flash * 0.5)
      root.rotation.z = Math.sin(time * 30) * 0.06 * wobble
    },
  }
}
