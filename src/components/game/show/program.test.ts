import { it, expect } from 'vitest'
import {
  acts,
  crowd,
  takesOver,
  anyone,
  companyScenes,
  playlist,
  scenesFor,
  closeUp,
  HEADROOM,
  duet,
  roster,
  family,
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
it('plays every scene once, in a shuffled order, before repeating any', () => {
  const id = (s: { who: string; story: string }) => s.who + ':' + s.story
  const deal = playlist(() => companyScenes())
  const size = companyScenes().length
  const pass = Array.from({ length: size }, () => id(deal()))
  expect(new Set(pass).size).toBe(size)
  const stories = new Set(pass.map((x) => x.split(':')[1]))
  for (const story of [...Object.keys(acts), ...anyone])
    expect(stories.has(story)).toBe(!['push', 'hang'].includes(story))
  for (const who of family) expect(pass).toContain(who + ':cell')
  const orders = new Set(
    Array.from({ length: 5 }, () => {
      const again = playlist(() => companyScenes())
      return Array.from({ length: size }, () => again().story).join()
    }),
  )
  expect(orders.size).toBeGreaterThan(1)
})
it('never plays the same scene twice in a row, even across passes', () => {
  const deal = playlist(() => scenesFor('Trey', ['Trey', 'Ashley']))
  let last = deal()
  for (let i = 0; i < 500; i++) {
    const next = deal()
    expect(next).not.toEqual(last)
    last = next
  }
})
it('only deals scenes the cast on hand can play, and can leave out result reactions', () => {
  for (const who of family) {
    const cast = roster(duet(who), who)
    const scenes = scenesFor(who, cast)
    expect(scenes.length).toBeGreaterThan(anyone.length + 1)
    for (const { story } of scenes)
      expect(roster(story, who).every((name) => cast.includes(name))).toBe(true)
    for (const { story } of scenesFor(who, family, false)) expect(anyone).not.toContain(story)
  }
})
it('takes over the screen for gags and specialties only', () => {
  for (const { story } of companyScenes()) expect(takesOver(story)).toBe(!anyone.includes(story))
  for (const story of ['push', 'hang', 'welcome', 'victory', 'oops'] as const)
    expect(takesOver(story)).toBe(false)
})
it('gives everyone their own spot on screen when the whole family fills it', () => {
  for (const wide of [true, false]) {
    const spots = family.map((_, i) => crowd(i, family.length, wide))
    expect(new Set(spots.map((s) => s.row + ':' + s.x)).size).toBe(family.length)
    for (const s of spots) {
      expect(s.x).toBeGreaterThan(0)
      expect(s.x).toBeLessThan(1)
      expect(s.row).toBeLessThan(s.rows)
    }
  }
})
