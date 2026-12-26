import { describe, it, expect } from 'vitest'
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
  companies,
  everyone,
  formation,
  resultsCast,
  finishMove,
  resultMove,
} from './program'
import { names } from './faces'
import type { PublicPlayer } from '@/lib/types'

it('can reach every solo and both members of each pair from a welcome screen', () => {
  expect([...everyone].sort()).toEqual([...names].sort())
  for (const who of everyone) {
    const pair = roster(duet(who), who)
    expect(pair).toContain(who)
    expect(pair).toHaveLength(2)
    for (const other of pair)
      expect(scenesFor(other, pair).map((s) => s.story)).toContain(duet(who))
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
  const deal = playlist(() => companyScenes(companies.wilder))
  const size = companyScenes(companies.wilder).length
  const pass = Array.from({ length: size }, () => id(deal()))
  expect(new Set(pass).size).toBe(size)
  const stories = new Set(pass.map((x) => x.split(':')[1]))
  for (const story of [...Object.keys(acts), ...anyone])
    expect(stories.has(story)).toBe(!['push', 'hang'].includes(story))
  for (const who of companies.wilder) expect(pass).toContain(who + ':cell')
  const orders = new Set(
    Array.from({ length: 5 }, () => {
      const again = playlist(() => companyScenes(companies.wilder))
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
  for (const who of everyone) {
    const cast = roster(duet(who), who)
    const scenes = scenesFor(who, cast)
    expect(scenes.length).toBeGreaterThan(anyone.length + 1)
    for (const { story } of scenes)
      expect(roster(story, who).every((name) => cast.includes(name))).toBe(true)
    for (const { story } of scenesFor(who, everyone, false)) expect(anyone).not.toContain(story)
  }
})
it('takes over the screen for gags and specialties only', () => {
  for (const { story } of companyScenes(everyone))
    expect(takesOver(story)).toBe(!anyone.includes(story))
  for (const story of ['push', 'hang', 'welcome', 'victory', 'oops'] as const)
    expect(takesOver(story)).toBe(false)
})
it('gives everyone their own spot on screen when the whole family fills it', () => {
  for (const wide of [true, false])
    for (const cast of Object.values(companies)) {
      const spots = cast.map((_, i) => crowd(i, cast.length, wide))
      expect(new Set(spots.map((s) => s.row + ':' + s.x)).size).toBe(cast.length)
      for (const s of spots) {
        expect(s.x).toBeGreaterThan(0)
        expect(s.x).toBeLessThan(1)
        expect(s.row).toBeLessThan(s.rows)
      }
    }
})
it('gives the Fletchers a show of their own, with nobody missing from a scene', () => {
  const cast = companies.fletcher
  const scenes = companyScenes(cast)
  for (const { who, story } of scenes)
    expect(roster(story, who).every((name) => cast.includes(name))).toBe(true)
  for (const who of cast) expect(scenes).toContainEqual({ who, story: 'cell' })
  expect(scenes.filter((s) => takesOver(s.story)).length).toBeGreaterThanOrEqual(8)
})
it('puts the families of whoever is playing on the results stage', () => {
  const as = (...profiles: PublicPlayer['profile'][]) =>
    resultsCast(profiles.map((profile) => ({ profile })))
  expect(as()).toEqual(companies.wilder)
  expect(as(null, 'Trey')).toEqual(companies.wilder)
  expect(as('Steve', null)).toEqual(companies.fletcher)
  expect(as('Steve', 'Trey')).toEqual(everyone)
})
describe('formation', () => {
  it('keeps the ten Wilders exactly where they were before the Fletchers came', () => {
    const wide = formation(10, 1200, 165)
    expect(wide.base).toBeCloseTo(Math.min(165 * 0.84, 1200 * 0.194))
    for (let i = 0; i < 10; i++)
      expect(wide.x(i)).toBeCloseTo(wide.side + ((1 - 2 * wide.side) * i) / 9)
    const phone = formation(10, 360, 160)
    expect(phone).toMatchObject({ rows: 2, cols: 5 })
    expect(phone.base).toBeCloseTo(Math.min(160 * 0.459, 360 * 0.363))
    for (let i = 0; i < 10; i++) expect(phone.x(i)).toBeCloseTo(((i % 5) + 0.5) / 5)
  })
  it.each([1, 3, 10, 13])('keeps %i people apart and on the stage', (count) => {
    for (const [w, h] of [
      [1800, 200],
      [1200, 165],
      [700, 110],
      [360, 160],
    ]) {
      const { base, x, row, rows } = formation(count, w, h)
      const spots = Array.from({ length: count }, (_, i) => ({ x: x(i), row: row(i) }))
      spots.forEach((s, i) => {
        expect(s.row).toBeLessThan(rows)
        expect(s.x * w - 0.25 * base).toBeGreaterThanOrEqual(-1)
        expect(s.x * w + 0.25 * base).toBeLessThanOrEqual(w + 1)
        const next = spots[i + 1]
        if (next?.row === s.row) expect((next.x - s.x) * w).toBeGreaterThan(0.35 * base)
      })
    }
  })
})
