import { expect, it } from 'vitest'
import { CATEGORIES } from '@/lib/game-logic'
import { matchesMovie, SEED_QUESTIONS, type SeedQuestion } from './seed'

it('has only complete questions, each asked once and with a source', () => {
  expect(SEED_QUESTIONS.length).toBeGreaterThan(0)
  expect(new Set(SEED_QUESTIONS.map((q) => q.prompt)).size).toBe(SEED_QUESTIONS.length)
  for (const q of SEED_QUESTIONS) {
    expect(CATEGORIES).toContain(q.category)
    expect(q.prompt.length).toBeLessThanOrEqual(200)
    expect(q.answer.length).toBeGreaterThan(0)
    expect(q.answer.length).toBeLessThanOrEqual(140)
    expect(q.sourceNote).toMatch(/^https:/)
  }
})

it('has nothing about Christmas', () => {
  expect(JSON.stringify(SEED_QUESTIONS)).not.toMatch(/christmas|santa|xmas|reindeer|yule|\belf\b/i)
})

it('requires both the movie title and storyline, allowing alternate titles without a year', () => {
  const movie: SeedQuestion = {
    category: 'Mystery Movie Posters',
    prompt: 'The Blob (1958)',
    titles: ['The Blob', 'The Molten Meteor'],
    answer: 'The Blob — A hungry jelly from space eats a small town.',
    sourceNote: '',
  }
  const matches = (title: string, story: string) =>
    matchesMovie(movie.prompt, title, story, [movie])
  const story = 'a hungry jelly from space eats a small town'
  expect(matches('The Blob', story)).toBe(true)
  expect(matches(movie.prompt, story)).toBe(true)
  expect(matches('Molten Meteor', story)).toBe(true)
  expect(matches('The Blob', 'Different plot')).toBe(false)
  expect(matches('Wrong title', story)).toBe(false)
})
