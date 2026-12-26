// Joints that can be turned in the creature's own directions (x side, y up, z forward),
// whatever way the bones of the model happen to point.
import * as THREE from 'three'

const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3()

export const JOINTS = ['hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'tail1', 'tail2', 'tail3',
  'FL1', 'FL2', 'FL3', 'FR1', 'FR2', 'FR3', 'BL1', 'BL2', 'BL3', 'BR1', 'BR2', 'BR3']

export class Rig {
  constructor(model, find) {
    model.updateMatrixWorld(true)
    const own = model.getWorldQuaternion(new THREE.Quaternion()).invert()
    this.joints = {}
    for (const name of JOINTS) {
      const node = find(name)
      if (!node) continue
      const parent = node.parent.getWorldQuaternion(new THREE.Quaternion()).premultiply(own)
      this.joints[name] = {
        node, rest: node.quaternion.clone(), place: node.position.clone(), parent, back: parent.clone().invert(),
        scale: node.parent.getWorldScale(new THREE.Vector3()).x / model.getWorldScale(new THREE.Vector3()).x,
      }
    }
  }

  turn(name, x, y = 0, z = 0) {
    const j = this.joints[name]
    if (!j) return
    q1.setFromEuler(e.set(x, y, z, 'YXZ'))
    j.node.quaternion.copy(q2.copy(j.back).multiply(q1).multiply(j.parent)).multiply(j.rest)
  }

  move(name, x, y, z) {
    const j = this.joints[name]
    if (j) j.node.position.copy(v.set(x, y, z).applyQuaternion(j.back).divideScalar(j.scale)).add(j.place)
  }
}
