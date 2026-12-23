import { Matrix4, Quaternion, Vector3 } from 'three'
import type { Model } from './models'

const direction = new Vector3(),
  pole = new Vector3(),
  y = new Vector3(),
  z = new Vector3(),
  x = new Vector3()
const frame = new Matrix4(),
  rotation = new Quaternion()
type Arm = Model['arms'][number]
// Local +Z points at the viewer. The sleeve and cuff extend along local -Y.
// Pick a wrist point and an outward elbow plane. Only the shoulder can swivel.
// The forearm hinges toward the palm about its own X axis, never in reverse.
export function reachArm(arm: Arm, out: number, up: number, front: number, blend = 1) {
  const { upper, elbow, hand } = arm
  const side = Math.sign(upper.position.x)
  const a = -elbow.position.y,
    b = -hand.position.y
  direction.set(out * side, up, front)
  const distance = Math.min(a + b - 0.18, Math.max(20, direction.length()))
  if (direction.lengthSq() < 1e-6) direction.set(0, -1, 0)
  direction.normalize()
  pole.set(side * (0.58 + 0.24 * direction.y), -1, -0.72)
  pole.addScaledVector(direction, -pole.dot(direction))
  if (pole.lengthSq() < 1e-6) pole.set(0, 0, -1).addScaledVector(direction, direction.z)
  pole.normalize()
  const along = (distance * distance + a * a - b * b) / (2 * distance)
  const offset = Math.sqrt(Math.max(0, a * a - along * along))
  y.copy(direction).multiplyScalar(-along).addScaledVector(pole, -offset).normalize()
  x.crossVectors(y, direction).normalize()
  z.crossVectors(x, y)
  rotation.setFromRotationMatrix(frame.makeBasis(x, y, z))
  upper.quaternion.slerp(rotation, blend)
  const bend = Math.acos(
    Math.max(-1, Math.min(1, (distance * distance - a * a - b * b) / (2 * a * b))),
  )
  elbow.rotation.set(elbow.rotation.x + (-bend - elbow.rotation.x) * blend, 0, 0)
}

// Keep a prop upright relative to the chest while still following its wrist.
export function hold(
  arm: Arm,
  prop: Model['accessory'],
  dx: number,
  dy: number,
  dz: number,
  tilt = 0,
) {
  rotation
    .copy(arm.upper.quaternion)
    .multiply(arm.elbow.quaternion)
    .multiply(arm.hand.quaternion)
    .invert()
  prop.quaternion.copy(rotation)
  prop.position.set(dx, dy, dz).applyQuaternion(rotation)
  prop.rotateZ(tilt)
}
