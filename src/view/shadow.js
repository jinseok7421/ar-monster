// three.js draws every shadow with one material that all share, and builds another program for it whenever a skinned body follows
// a plain one, a different one depending on the order they happen to come in. So one was now and then missing until the middle of
// a fight, which stops the picture. With a material for each of the two there are two programs, whatever the order.
import { MeshDepthMaterial } from 'three'
const SKINNED = new MeshDepthMaterial(), PLAIN = new MeshDepthMaterial()
export function casts(mesh) {
  mesh.castShadow = true
  mesh.customDepthMaterial = mesh.isSkinnedMesh ? SKINNED : PLAIN
  return mesh
}
