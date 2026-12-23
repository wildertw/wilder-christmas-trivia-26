import { describe, expect, it } from 'vitest'
import { Group, Vector3 } from 'three'
import { reachArm } from './arms'

describe('Wilder arm rig', () => {
  it.each([-1, 1])(
    'keeps wrist targets in front of shoulder %i and elbows flexing forward',
    (side) => {
      const upper = new Group(),
        elbow = new Group(),
        hand = new Group()
      upper.add(elbow)
      elbow.add(hand)
      upper.position.set(side * 32, 55, 0)
      elbow.position.y = -31
      hand.position.y = -28
      const arm = { upper, elbow, hand }
      for (const [out, up, front] of [
        [12, -54, 10],
        [39, 32, 17],
        [-17, -4, 38],
        [9, 16, 51],
        [22, 51, 14],
        [-35, 17, 40],
        [4, 21, 40],
        [26, -50, 11],
      ]) {
        reachArm(arm, out, up, front)
        const target = upper.position.clone().add(new Vector3(side * out, up, front))
        expect(hand.getWorldPosition(new Vector3()).distanceTo(target)).toBeLessThan(0.001)
        expect(elbow.rotation.x).toBeLessThan(0)
        expect(elbow.rotation.x).toBeGreaterThan(-2.5)
        expect(elbow.rotation.y).toBe(0)
        expect(elbow.rotation.z).toBe(0)
        for (let frame = 0; frame <= 20; frame++) {
          reachArm(arm, 6, -56, 10)
          reachArm(arm, out, up, front, frame / 20)
          expect(hand.getWorldPosition(new Vector3()).z).toBeGreaterThan(0)
        }
      }
    },
  )
})
