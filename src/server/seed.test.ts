import { expect, it } from 'vitest'
import { CATEGORIES, pickNextQuestion } from '@/lib/game-logic'
import { SEED_QUESTIONS } from './seed'

it('has a complete playable bank without placeholder answers', () => {
  expect(SEED_QUESTIONS).toHaveLength(94)
  expect(new Set(SEED_QUESTIONS.map((q) => q.prompt)).size).toBe(94)
  for (const q of SEED_QUESTIONS) {
    expect(q.answer).not.toMatch(
      /requires verification|pending verification|candidate acronym/i,
    )
    expect(q.answer.length).toBeGreaterThan(0)
    expect(q.answer.length).toBeLessThanOrEqual(140)
  }
  const bank = SEED_QUESTIONS.map((q, i) => ({
    ...q,
    id: String(i),
    sortOrder: i,
  }))
  const used = new Set<string>()
  for (let i = 0; i < 30; i++) {
    const next = pickNextQuestion(bank, used, i + 1)!
    const category = CATEGORIES[i % CATEGORIES.length]
    if (bank.some(q => q.category === category && !used.has(q.id))) {
      expect(next.category).toBe(category)
    }
    used.add(next.id)
  }
  expect(used.size).toBe(30)
})

it('requires both the movie title and storyline, allowing alternate titles without a year', async () => {
  const { POSTERS, matchesMovie } = await import('./seed')
  expect(POSTERS).toHaveLength(3)
  for (const movie of POSTERS) {
    const [title, story] = movie.answer.split(' — ')
    expect(matchesMovie(movie.prompt, title, story)).toBe(true)
    expect(matchesMovie(movie.prompt, movie.prompt, story)).toBe(true)
    expect(matchesMovie(movie.prompt, movie.titles![1], story)).toBe(true)
    expect(matchesMovie(movie.prompt, title, 'Different plot')).toBe(false)
    expect(matchesMovie(movie.prompt, 'Wrong title', story)).toBe(false)
  }
})
