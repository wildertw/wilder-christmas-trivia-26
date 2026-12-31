import { expect, it } from 'vitest'
import { contrast, nextColor, PLAYER_COLORS, textOn } from './player-colors'

/** Distance in OKLab, where about 0.02 is the smallest difference people notice side by side. */
function lab(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}
function closest(colors: readonly string[]) {
  let best = { gap: Infinity, pair: '' }
  colors.forEach((a, i) =>
    colors.slice(i + 1).forEach((b) => {
      const [p, q] = [lab(a), lab(b)]
      const gap = Math.hypot(...p.map((v, k) => v - q[k]))
      if (gap < best.gap) best = { gap, pair: `${a} ${b}` }
    }),
  )
  return best
}

it('has 24 clearly different colors, the first eight most of all', () => {
  expect(PLAYER_COLORS).toHaveLength(24)
  expect(closest(PLAYER_COLORS).gap, closest(PLAYER_COLORS).pair).toBeGreaterThan(0.08)
  const first = closest(PLAYER_COLORS.slice(0, 8))
  expect(first.gap, first.pair).toBeGreaterThan(0.15)
})

it('keeps the name readable on every color', () => {
  for (const c of PLAYER_COLORS) expect(contrast(c, textOn(c)), c).toBeGreaterThanOrEqual(4.5)
})

it('hands out the first free color, and reuses one that was given back', () => {
  expect(nextColor([])).toBe(0)
  expect(nextColor([0, 2, null])).toBe(1)
  expect(nextColor(PLAYER_COLORS.keys())).toBeNull()
})
