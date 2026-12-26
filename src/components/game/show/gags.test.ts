import { describe, expect, it } from 'vitest'
import { caught, SNOW, straggles, WALL } from './gags'
import { companies, duration, everyone } from './program'

const over = (from: number, to: number) =>
  Array.from({ length: Math.round((to - from) * 60) + 1 }, (_, i) => from + i / 60)

describe('the snowball fight', () => {
  it('flies over a ducking Jimmy and well past him', () => {
    const flight = over(1.5, 3).flatMap((t) => SNOW.over(t) ?? [])
    const passing = flight.find((f) => f.u >= 1)!
    expect(passing.up).toBeGreaterThan(1)
    expect(flight.at(-1)!.u).toBeGreaterThan(1.5)
  })
  it('comes back at face height and stops at the face', () => {
    const flight = over(4, 5).flatMap((t) => SNOW.back(t) ?? [])
    expect(flight.at(-1)!.u).toBeGreaterThan(0.9)
    expect(flight.at(-1)!.up).toBeCloseTo(0.69, 1)
    expect(SNOW.back(SNOW.hit + 0.01)).toBeNull()
    expect(duration('snow') - SNOW.hit).toBeGreaterThan(1.5)
  })
})

describe('the glass wall', () => {
  it('is hit at full speed', () => {
    const step = (t: number) => WALL.at(t).arrive - WALL.at(t - 0.1).arrive
    expect(step(WALL.hit)).toBeGreaterThan(step(0.6))
    expect(WALL.at(WALL.hit).arrive).toBe(1)
  })
  it('holds him, drops him, and has him back on his feet by the end', () => {
    expect(WALL.at(1.9)).toMatchObject({ stuck: 1, down: 0 })
    expect(WALL.at(3)).toMatchObject({ stuck: 0, down: 1 })
    expect(WALL.at(duration('wall')).down).toBe(0)
  })
})

describe('the freeze', () => {
  it('stops everyone but one straggler per family, who stops last', () => {
    for (const cast of Object.values(companies))
      expect(cast.filter((who) => straggles(who))).toHaveLength(1)
    for (const who of everyone) {
      const moving = caught(who, 2).cue.t !== caught(who, 1).cue.t
      expect(moving).toBe(straggles(who))
      expect(caught(who, 3).cue.t).toBe(caught(who, 3.3).cue.t)
    }
  })
  it('starts and ends from rest, without a jump on the way', () => {
    for (const who of everyone) {
      expect(caught(who, 0).cue.t).toBe(0)
      for (const t of over(0, duration('freeze')))
        expect(Math.abs(caught(who, t + 1 / 60).cue.t - caught(who, t).cue.t)).toBeLessThan(0.15)
      if (!straggles(who)) expect(caught(who, duration('freeze')).cue.t).toBe(0)
    }
  })
})
