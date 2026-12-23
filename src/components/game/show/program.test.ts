import { it, expect } from 'vitest'
import {
  closeUp,
  HEADROOM,
  duet,
  roster,
  family,
  first,
  stageOrder,
  finishMove,
  resultMove,
} from './program'
import type { PublicPlayer } from '@/lib/types'

it('can reach every solo and both members of each pair from a welcome screen', () => {
  expect([...stageOrder].sort()).toEqual([...family].sort())
  for (const who of family) {
    const pair = roster(duet(who), who)
    expect(pair).toContain(who)
    expect(pair).toHaveLength(2)
    expect(roster(first[who], who).every((name) => pair.includes(name))).toBe(true)
    for (const other of pair) expect(duet(other)).toBe(duet(who))
  }
})
it('respects ties, missing players and guests in the final standings', () => {
  const players: PublicPlayer[] = ['Trey', 'Ashley', 'Guest'].map((name, i) => ({
    name,
    score: 10,
    id: String(i),
    profile: name === 'Trey' || name === 'Ashley' ? name : null,
    online: true,
    isBot: false,
  }))
  expect(finishMove(players, 'missing')).toBe('wave')
  expect(finishMove(players, '1')).toBe('victory')
  players[2].score = 15
  expect(finishMove(players, '0')).toBe('pack')
  expect(finishMove(players, '1')).toBe('pack')
  players[0].score = 12
  expect(finishMove(players, '0')).toBe('wave')
})
it('never plays a score reaction without public results', () => {
  for (const phase of ['bluff', 'review', 'read', 'vote', 'reveal'] as const)
    expect(resultMove({ phase, reveal: null }, 'Ashley')).toBe('wave')
})
it('leaves enough canvas above the box for the tallest close-up', () => {
  for (const height of Object.values(closeUp)) expect(height).toBeLessThan(1 + HEADROOM - 0.1)
})
