/**
 * Pure game rules shared by the server and unit tests.
 * Nothing in this file contains answers or question data.
 */

export const CATEGORIES = [
  'Weird Words',
  'Peculiar People',
  'Bizarre Movies',
  'Strange Initials',
  'Ridiculous History',
  'Christmas Oddities',
  'Mystery Movie Posters',
] as const
export type Category = (typeof CATEGORIES)[number]

export const CATEGORY_PROMPT: Record<Category, string> = {
  'Weird Words': 'What does this word mean?',
  'Peculiar People': 'Who was this person?',
  'Bizarre Movies': 'What is this movie about?',
  'Strange Initials': 'What do these initials stand for?',
  'Mystery Movie Posters':
    'What is the name of this Christmas movie, and what is its basic storyline?',
  'Christmas Oddities': 'What is it?',
  'Ridiculous History': 'What happened?',
}

/** What to ask under a prompt. Empty when the prompt is already a question. */
export const questionFor = (category: Category, prompt: string) =>
  prompt.endsWith('?') ? '' : (CATEGORY_PROMPT[category] ?? 'What is it?')

export const POINTS = {
  correctAnswer: 3,
  correctVote: 2,
  fooledPerPlayer: 1,
} as const

/**
 * Round state machine:
 *   bluff  (timed)    players write answers
 *   review (untimed)  host approves answers that match the truth
 *   read   (untimed)  ballot is locked + shuffled; host reads the lettered answers aloud.
 *                     No votes, no timer. Only the host's "Start voting" leaves this phase.
 *   vote   (timed)    players vote; full vote timer starts when the host starts voting
 *   reveal            scores are awarded exactly once
 */
export type Phase = 'bluff' | 'review' | 'read' | 'vote' | 'reveal'
export const PHASES: readonly Phase[] = ['bluff', 'review', 'read', 'vote', 'reveal']

/** Phases whose timer may expire and move the round forward on its own. */
export const TIMED_PHASES: readonly Phase[] = ['bluff', 'vote']

/** The only phase each host step may start from, and where it goes. */
export const HOST_STEPS = {
  closeAnswers: { from: 'bluff', to: 'review' },
  lockBallot: { from: 'review', to: 'read' },
  startVoting: { from: 'read', to: 'vote' },
  reveal: { from: 'vote', to: 'reveal' },
} as const satisfies Record<string, { from: Phase; to: Phase }>
export type HostStep = keyof typeof HOST_STEPS

export function hostStepFor(phase: Phase): HostStep | null {
  for (const [step, t] of Object.entries(HOST_STEPS)) if (t.from === phase) return step as HostStep
  return null
}

/** What an expired timer does. Untimed phases (review, read, reveal) never move on their own. */
export function phaseAfterTimeout(phase: Phase): Phase | null {
  if (phase === 'bluff') return 'review'
  if (phase === 'vote') return 'reveal'
  return null
}

export function ballotVisible(phase: Phase): boolean {
  return phase === 'read' || phase === 'vote' || phase === 'reveal'
}

export function ballotLetter(index: number): string {
  // A..Z, then AA, AB… (ballots are capped well below this, but stay correct anyway)
  let n = index
  let out = ''
  do {
    out = String.fromCharCode(65 + (n % 26)) + out
    n = Math.floor(n / 26) - 1
  } while (n >= 0)
  return out
}

/** Lowercase, strip accents/punctuation/articles so near-identical answers compare equal. */
export function normalizeAnswer(input: string): string {
  return (
    input
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      // Letters NFKD can't decompose (e.g. Icelandic ð in "Jólabókaflóð").
      .replace(/ð/g, 'd')
      .replace(/þ/g, 'th')
      .replace(/æ/g, 'ae')
      .replace(/ø/g, 'o')
      .replace(/ß/g, 'ss')
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\b(a|an|the)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  )
}

/** Category for a 1-based round number: cycles through the categories. */
export function categoryForRound(roundNumber: number): Category {
  return CATEGORIES[(roundNumber - 1) % CATEGORIES.length]
}

export function multiplierForRound(roundNumber: number, totalRounds: number): number {
  return roundNumber === totalRounds ? 2 : 1
}

export interface BankItem {
  id: string
  category: string
  sortOrder: number
}

/**
 * Choose the next unused question, preferring the category scheduled for this round.
 * Falls back to any remaining unused question so a thin category never stalls the game.
 */
export function pickNextQuestion<T extends BankItem>(
  bank: T[],
  usedIds: Set<string>,
  roundNumber: number,
): T | null {
  const unused = bank.filter((q) => !usedIds.has(q.id)).sort((a, b) => a.sortOrder - b.sortOrder)
  if (unused.length === 0) return null
  const wanted = categoryForRound(roundNumber)
  return unused.find((q) => q.category === wanted) ?? unused[0]
}

export interface SubmissionInput {
  playerId: string
  text: string
  normalized: string
  isCorrect: boolean
}

export interface BallotDraft {
  text: string
  isTruth: boolean
  authorIds: string[]
}

/**
 * Build ballot entries: the truth plus one entry per distinct (normalized) bluff.
 * Correct submissions are excluded; those players score instead of voting.
 */
export function buildBallotDrafts(answer: string, subs: SubmissionInput[]): BallotDraft[] {
  const truthKey = normalizeAnswer(answer)
  const drafts: BallotDraft[] = [{ text: answer, isTruth: true, authorIds: [] }]
  const byKey = new Map<string, BallotDraft>()
  for (const s of subs) {
    if (s.isCorrect) continue
    // A bluff identical to the truth is always treated as correct upstream; guard anyway.
    if (s.normalized === truthKey) continue
    const existing = byKey.get(s.normalized)
    if (existing) {
      existing.authorIds.push(s.playerId)
    } else {
      const d: BallotDraft = { text: s.text, isTruth: false, authorIds: [s.playerId] }
      byKey.set(s.normalized, d)
      drafts.push(d)
    }
  }
  return drafts
}

/**
 * Fisher–Yates shuffle. `randomInt(n)` must return a uniform integer in [0, n);
 * the server passes node:crypto's rejection-sampled randomInt. Returns a new array.
 */
export function shuffle<T>(items: readonly T[], randomInt: (maxExclusive: number) => number): T[] {
  const arr = items.slice()
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    if (!Number.isInteger(j) || j < 0 || j > i) throw new RangeError('random index out of range')
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

export interface ScoringOption {
  id: string
  isTruth: boolean
  authorIds: string[]
}
export interface ScoringVote {
  playerId: string
  optionId: string
}
export type ScoreReason = 'correct_answer' | 'correct_vote' | 'fooled'
export interface ScoreAward {
  playerId: string
  reason: ScoreReason
  points: number
}

/**
 * Compute every award for a round. One award per (player, reason), so the
 * database unique key can reject any duplicate scoring attempt.
 * Self-votes and votes by correct submitters are ignored defensively.
 */
export function computeRoundScores(args: {
  correctPlayerIds: string[]
  options: ScoringOption[]
  votes: ScoringVote[]
  multiplier: number
}): ScoreAward[] {
  const { options, votes, multiplier } = args
  const correct = new Set(args.correctPlayerIds)
  const optionById = new Map(options.map((o) => [o.id, o]))
  const awards: ScoreAward[] = []

  for (const pid of correct) {
    awards.push({
      playerId: pid,
      reason: 'correct_answer',
      points: POINTS.correctAnswer * multiplier,
    })
  }

  const seenVoters = new Set<string>()
  const fooledCount = new Map<string, number>()
  for (const v of votes) {
    if (seenVoters.has(v.playerId) || correct.has(v.playerId)) continue
    const opt = optionById.get(v.optionId)
    if (!opt || opt.authorIds.includes(v.playerId)) continue
    seenVoters.add(v.playerId)
    if (opt.isTruth) {
      awards.push({
        playerId: v.playerId,
        reason: 'correct_vote',
        points: POINTS.correctVote * multiplier,
      })
    } else {
      for (const author of opt.authorIds) {
        fooledCount.set(author, (fooledCount.get(author) ?? 0) + 1)
      }
    }
  }
  for (const [pid, count] of fooledCount) {
    awards.push({
      playerId: pid,
      reason: 'fooled',
      points: POINTS.fooledPerPlayer * count * multiplier,
    })
  }
  return awards
}

/** Rank players; ties share a place. */
export function rankPlayers<T extends { score: number; name: string }>(
  list: T[],
): (T & { place: number })[] {
  const sorted = list.slice().sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
  let place = 0
  let prev: number | null = null
  return sorted.map((p, i) => {
    if (p.score !== prev) place = i + 1
    prev = p.score
    return { ...p, place }
  })
}

/** Everyone in 1st to 3rd place. Ties share a place, so this can be more than three people. */
export function podium<T extends { place: number }>(ranked: T[]): T[] {
  return ranked.filter((p) => p.place <= 3)
}

/**
 * The families, each in the order of its portrait sheet (row-major, see `sheet`). A profile can be
 * claimed by at most one player per room (enforced server-side), and names are unique across families.
 */
export const FAMILIES = [
  {
    key: 'wilder',
    title: 'The Wilders',
    sheet: { cols: 3, rows: 3 },
    members: ['Ashley', 'Trey', 'Harriett', 'Richard', 'Jamie', 'Jimmy', 'Ben', 'Autumn', 'Parker'],
  },
  {
    key: 'fletcher',
    title: 'The Fletchers',
    sheet: { cols: 3, rows: 1 },
    members: ['Heather', 'Christian', 'Steve'],
  },
] as const
export type FamilyKey = (typeof FAMILIES)[number]['key']
export type ProfileKey = (typeof FAMILIES)[number]['members'][number]

/** Everyone who can be claimed, family by family. */
export const PROFILES = [...FAMILIES[0].members, ...FAMILIES[1].members] as const

export function familyOf(profile: ProfileKey) {
  return FAMILIES.find((f) => (f.members as readonly ProfileKey[]).includes(profile))!
}

export function isProfileKey(v: unknown): v is ProfileKey {
  return typeof v === 'string' && (PROFILES as readonly string[]).includes(v)
}

/** CSS background-size and position that show a profile's tile of its family's sheet. */
export function profileTile(profile: ProfileKey): { size: string; position: string } {
  const { members, sheet } = familyOf(profile)
  const i = (members as readonly ProfileKey[]).indexOf(profile)
  const at = (n: number, count: number) => (count > 1 ? (n / (count - 1)) * 100 : 0)
  const x = at(i % sheet.cols, sheet.cols)
  const y = at(Math.floor(i / sheet.cols), sheet.rows)
  return { size: `${sheet.cols * 100}% ${sheet.rows * 100}%`, position: `${x}% ${y}%` }
}

/** True if a free-typed guest name would impersonate a family profile. */
export function isReservedProfileName(name: string): boolean {
  const n = name.trim().toLowerCase()
  return PROFILES.some((p) => p.toLowerCase() === n)
}
