import { describe, expect, it } from 'vitest'
import { finaleBeats, podiumOrder } from './finale'

describe('finaleBeats', () => {
  it('raises third, second, then first, and names the champion last', () => {
    const { at, nameMs } = finaleBeats([1, 2, 3, 3])
    expect(at(3)).toBeLessThan(at(2))
    expect(at(2)).toBeLessThan(at(1))
    expect(nameMs).toBeGreaterThan(at(1))
  })
  it('does not leave a pause for places nobody took', () => {
    expect(finaleBeats([1, 1, 1]).at(1)).toBe(finaleBeats([1, 2, 3]).at(3))
    expect(finaleBeats([1, 1, 3]).at(1)).toBe(finaleBeats([1, 2, 3]).at(2))
  })
})

describe('podiumOrder', () => {
  const across = (places: number[]) => {
    const order = podiumOrder(places)
    return places
      .map((p, i) => [order[i], p])
      .sort((a, b) => a[0] - b[0])
      .map(([, p]) => p)
  }
  it('stands first place in the middle, second on the left and third on the right', () => {
    expect(across([1, 2, 3])).toEqual([2, 1, 3])
    expect(across([1, 2, 3, 3])).toEqual([3, 2, 1, 3])
    expect(across([1, 1, 3])).toEqual([3, 1, 1])
    expect(across([1, 2, 2, 2, 2])).toEqual([2, 2, 1, 2, 2])
  })
})
