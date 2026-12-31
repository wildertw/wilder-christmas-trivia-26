import { normalizeAnswer, type Category } from '@/lib/game-logic'

export interface SeedQuestion {
  category: Category
  prompt: string
  answer: string
  sourceNote: string
  titles?: string[]
  clue?: string
  original?: string
}

// Only copied into new rooms. Existing host edits and lineups stay private to their rooms.
export const SEED_QUESTIONS: SeedQuestion[] = [
  {
    category: 'Ridiculous History',
    prompt: 'What voyage began on December 27, 1831, with Charles Darwin aboard?',
    answer: 'The second survey voyage of HMS Beagle.',
    sourceNote:
      'https://en.wikipedia.org/wiki/Second_voyage_of_HMS_Beagle · Medium · Also accept: Darwin’s Beagle voyage',
  },
  {
    category: 'Peculiar People',
    prompt: 'Who was Robert Peary Jr., born in 1903?',
    answer: 'The son of Arctic explorer Robert Peary.',
    sourceNote: 'https://en.wikipedia.org/wiki/Robert_Peary · Medium',
  },
  {
    category: 'Strange Initials',
    prompt: 'What does NORAD stand for?',
    answer: 'North American Aerospace Defense Command',
    sourceNote:
      'https://en.wikipedia.org/wiki/NORAD · Hard · Also accept: US spelling Defense or Canadian Defence',
  },
  {
    category: 'Ridiculous History',
    prompt: 'What is the Night of the Radishes?',
    answer: 'A Mexican festival featuring elaborate sculptures carved from radishes',
    sourceNote: 'https://en.wikipedia.org/wiki/Night_of_the_Radishes · Medium',
  },
  {
    category: 'Ridiculous History',
    prompt: 'Which two pieces of Web software had Tim Berners-Lee’s team built by the end of 1990?',
    answer: 'The first web browser and web server.',
    sourceNote: 'https://en.wikipedia.org/wiki/History_of_the_World_Wide_Web · Medium',
  },
  {
    category: 'Weird Words',
    prompt: 'What is kiviak, a traditional celebration food in Greenland?',
    answer: 'Small seabirds fermented inside a sealskin',
    sourceNote: 'https://en.wikipedia.org/wiki/Kiviak · Hard',
  },
]

/** Mystery Movie Posters. Each needs `titles`, `clue` and `original`; there are none yet. */
export const POSTERS = SEED_QUESTIONS.filter((q) => q.clue && q.original)

// Compare the title and plot separately. The host reviews paraphrases before voting.
export function matchesMovie(
  prompt: string,
  title: string,
  story: string,
  posters: SeedQuestion[] = POSTERS,
) {
  const movie = posters.find((q) => q.prompt === prompt)
  if (!movie?.titles) return false
  const plot = movie.answer.split(' — ')[1]
  const year = prompt.slice(-5, -1)
  const withoutYear = title.replace(new RegExp('\\s*\\(?' + year + '\\)?$'), '')
  return (
    movie.titles.some((t) => normalizeAnswer(t) === normalizeAnswer(withoutYear)) &&
    normalizeAnswer(story) === normalizeAnswer(plot)
  )
}

export const MOVIE_BLUFFS = [
  'The Last Encore — A stranded magician has one night to save the town parade.',
  'Out of Tune — Two rival choirs compete to wake a sleeping village.',
  'One Wish Left — A lost letter sends a family on a midnight treasure hunt.',
]

/** Canned bluffs for clearly-labeled demo bots. */
export const DEMO_BLUFFS = [
  'A Norwegian sweater made of goat hair',
  'A loaf of bread used as a doorstop',
  'The person in charge of untangling ropes',
  'A Victorian law against whistling indoors',
  'A musical group of singing ferrets',
  'A sock-eating household moth',
  'Grandma’s secret gravy recipe society',
  'A lawnmower-racing league in Ohio',
  'A haunted wedding cake',
  'The world’s first left-handed teapot',
]
