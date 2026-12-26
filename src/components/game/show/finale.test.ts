import { describe, expect, it } from 'vitest'
import { cheer, CHEER, finaleBeats, finaleSpots, podiumOrder } from './finale'

const edge = 0.05
const homes = Array.from({ length: 10 }, (_, i) => edge + ((1 - 2 * edge) * i) / 9)
type Role = 'victory' | 'pack' | 'wave' | undefined
const cast = (roles: Record<number, Role>) => homes.map((_, i) => roles[i])
const times = Array.from({ length: 80 }, (_, i) => i / 4)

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

describe('cheer', () => {
  it('cheers twice, rests, then comes back for encores', () => {
    expect(cheer(0)).toBeNull()
    expect(cheer(0.5)).toBe(0)
    expect(cheer(0.5 + CHEER)).toBe(0)
    expect(cheer(8)).toBeNull()
    for (const t of [20, 50, 600]) {
      const next = times.filter((d) => d < 10.1 && cheer(t + d) !== null)
      expect(next.length).toBeGreaterThan(8)
      expect(next.length).toBeLessThan(20)
    }
  })
})

describe('finaleSpots', () => {
  const roles = cast({ 0: 'pack', 2: 'wave', 4: 'pack', 5: 'wave', 7: 'victory', 8: 'pack' })
  it('puts the champion in the middle, in front and bigger', () => {
    const spot = finaleSpots(homes, roles, 1, edge)[7]
    expect(spot).toMatchObject({ x: 0.5, front: 1 })
    expect(spot.scale).toBeGreaterThan(1.2)
  })
  it('never lets anyone who is leaving cross the champion', () => {
    for (const t of times.filter((t) => t >= 0.7)) {
      const spots = finaleSpots(homes, roles, t, edge)
      for (const i of [0, 4, 8]) expect(Math.abs(spots[i].x - 0.5)).toBeGreaterThan(0.09)
      expect(Math.sign(spots[4].x - 0.5)).toBe(-1)
      expect(Math.sign(spots[8].x - 0.5)).toBe(1)
    }
  })
  it('only sends last place home, and everyone else stays on the stage', () => {
    for (const t of times) {
      finaleSpots(homes, roles, t, edge).forEach((s, i) => {
        if (roles[i] === 'pack') return
        expect(s.gone).toBe(false)
        expect(s.x).toBeGreaterThanOrEqual(edge - 1e-9)
        expect(s.x).toBeLessThanOrEqual(1 - edge + 1e-9)
      })
    }
    expect(finaleSpots(homes, roles, 20, edge).map((s) => s.gone)).toEqual(
      roles.map((r) => r === 'pack'),
    )
  })
  it('moves smoothly: nobody jumps from one frame to the next', () => {
    for (const set of [roles, cast({ 1: 'victory', 2: 'victory', 9: 'pack' }), cast({ 3: 'pack' })])
      for (let t = 0; t < 20; t += 1 / 60) {
        const now = finaleSpots(homes, set, t, edge)
        const next = finaleSpots(homes, set, t + 1 / 60, edge)
        now.forEach((s, i) => expect(Math.abs(next[i].x - s.x)).toBeLessThan(0.025))
      }
  })
  it('keeps co-champions side by side, and a crowd of them where they are', () => {
    const two = finaleSpots(homes, cast({ 1: 'victory', 8: 'victory' }), 2, edge)
    expect(two[8].x - two[1].x).toBeCloseTo(0.1)
    const all = finaleSpots(
      homes,
      homes.map(() => 'victory' as const),
      2,
      edge,
    )
    expect(all.map((s) => s.x)).toEqual(homes)
  })
  it('keeps a small family on the stage, with room around the champion', () => {
    for (const step of [0.12, 0.34]) {
      const three = [0.5 - step, 0.5, 0.5 + step]
      for (const roles of [
        ['pack', 'wave', 'victory'],
        ['victory', 'victory', 'pack'],
      ] as Role[][])
        for (const t of times)
          finaleSpots(three, roles, t, 0.13, false, step).forEach((s, i) => {
            if (roles[i] === 'pack') return
            expect(s.x).toBeGreaterThanOrEqual(0.13 - 1e-9)
            expect(s.x).toBeLessThanOrEqual(0.87 + 1e-9)
          })
    }
  })
  it('leaves two rows where they are', () => {
    const rows = homes.map((_, i) => ((i % 5) + 0.5) / 5)
    finaleSpots(rows, cast({ 7: 'victory' }), 2, edge, true).forEach((s, i) =>
      expect(s.x).toBeCloseTo(rows[i]),
    )
  })
})
