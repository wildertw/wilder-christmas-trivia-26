import { expect, it } from 'vitest'
import { createPacer } from './pacing'

/** Frames drawn per second on a screen that refreshes every `refresh` ms. */
function drawn(refresh: number, acting: boolean, seconds = 1, pacer = createPacer()) {
  let last = 0,
    count = 0
  for (let i = 1; i * refresh <= seconds * 1000 + 0.01; i++) {
    const now = i * refresh
    if (!pacer(now, last, acting)) continue
    last = now
    count++
  }
  return Math.round(count / seconds)
}
it('draws scenes at the full rate of a 60 Hz TV, and at 60 on a 120 Hz phone', () => {
  expect(drawn(1000 / 60, true)).toBe(60)
  expect(drawn(1000 / 120, true)).toBe(60)
})
it('idles at an even 30 on both', () => {
  expect(drawn(1000 / 60, false)).toBe(30)
  expect(drawn(1000 / 120, false)).toBe(30)
})
it('settles at an even, lower rate on a device that cannot keep up, and stays there', () => {
  const pacer = createPacer()
  drawn(25, true, 4, pacer)
  expect(drawn(1000 / 60, true, 1, pacer)).toBe(30)
})
