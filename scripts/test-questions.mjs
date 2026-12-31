/** Made-up questions for the end-to-end tests, so they don't depend on what the real bank holds. */
const CATEGORIES = [
  'Weird Words',
  'Peculiar People',
  'Bizarre Movies',
  'Strange Initials',
  'Ridiculous History',
  'Curious Oddities',
]
export const TEST_QUESTIONS = Array.from({ length: 18 }, (_, i) => ({
  category: CATEGORIES[i % CATEGORIES.length],
  prompt: `Test question ${i + 1}`,
  answer: `Zanzibar answer ${i + 1}`,
  sourceNote: 'https://example.com/',
  verified: true,
}))
