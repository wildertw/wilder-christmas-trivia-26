import { describe, expect, it } from 'vitest'
import { names as everyone } from './faces'
import { featureNames, specialties } from './moves'
import { location, names, partner, sizes, introLength } from './stage'
import { reactions } from './reactions'
import { FAMILIES } from '@/lib/game-logic'
import type { PublicRound } from '@/lib/types'

describe('Wilder family show', () => {
  it('keeps the game profile order and treats the dog as a separate guest', () => {
    expect(names).toEqual([...FAMILIES[0].members, 'AutumnDog'])
    expect(everyone).toEqual([...names, ...FAMILIES[1].members])
    expect(everyone.every((name) => !!specialties[name])).toBe(true)
    expect(featureNames).toHaveLength(5)
    expect(introLength).toBeGreaterThanOrEqual(6)
    expect(introLength).toBeLessThanOrEqual(8)
    for (const id of names.keys()) {
      expect(partner[partner[id]]).toBe(id)
      expect(partner[id]).not.toBe(id)
    }
  })
  it.each([
    [1920, 1080],
    [1280, 720],
    [1024, 768],
    [390, 844],
    [360, 740],
    [844, 390],
  ])('fits the resting cast at %ix%i', (width, height) => {
    for (const id of names.keys()) {
      const p = location(id, width / height),
        halfWidth = ((p.h * sizes[id] * height) / width) * (id === 9 ? 0.294 : 0.227)
      expect(p.x - halfWidth).toBeGreaterThan(0)
      expect(p.x + halfWidth).toBeLessThan(1)
      expect(p.y - p.h * sizes[id]).toBeGreaterThan(0)
      expect(p.y).toBeLessThan(0.9)
    }
  })
  it('waits until the reveal, ignores guests and never treats a missing vote as a mistake', () => {
    const reveal: NonNullable<PublicRound['reveal']> = {
      answer: 'A',
      correctPlayers: ['Jamie'],
      correctTags: [{ profile: 'Jamie', name: 'Jamie', id: '4' }],
      sourceNote: '',
      startedAt: null,
      options: [
        {
          id: 'one',
          isTruth: false,
          text: 'B',
          authors: [],
          authorTags: [],
          voters: [],
          voterTags: [
            { id: '0', name: 'Ashley', profile: 'Ashley' },
            { id: '5', name: 'Guest', profile: null },
            { id: '1', profile: 'Trey', name: 'Trey' },
          ],
        },
      ],
      awards: [
        {
          playerId: '1',
          profile: 'Trey',
          name: 'Trey',
          points: 1,
          reasons: [{ reason: 'fooled', points: 1 }],
        },
      ],
    }
    expect(reactions({ phase: 'vote', reveal })).toEqual({})
    expect(reactions({ phase: 'reveal', reveal })).toEqual({
      Ashley: 'oops',
      Trey: 'bluff',
      Jamie: 'victory',
    })
  })
})
