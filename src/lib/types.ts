import type { Category, Phase, ProfileKey, ScoreReason } from './game-logic'

/** A public identity: name plus the claimed family profile (null for guests and bots). */
export interface PlayerTag {
  id: string
  name: string
  profile: ProfileKey | null
}

export interface PublicPlayer {
  id: string
  name: string
  profile: ProfileKey | null
  score: number
  isBot: boolean
  online: boolean
}

export interface BallotEntry {
  id: string
  text: string
}

export interface RevealOption {
  id: string
  text: string
  isTruth: boolean
  authors: string[]
  voters: string[]
  authorTags: PlayerTag[]
  voterTags: PlayerTag[]
}

export interface RoundAward {
  playerId: string
  name: string
  profile: ProfileKey | null
  points: number
  reasons: { reason: ScoreReason; points: number }[]
}

export interface PublicRound {
  number: number
  category: Category
  prompt: string
  poster?: string
  question: string
  multiplier: number
  isFinal: boolean
  phase: Phase
  endsAt: string | null
  pausedRemainingMs: number | null
  submittedPlayerIds: string[]
  votedPlayerIds: string[]
  eligibleVoterCount: number | null
  /**
   * Locked ballot (read, vote and reveal phases), in the stored shuffled order. Opaque ids
   * and text only — never marks the truth. Letter = index (A, B, C…) on every device.
   */
  ballot: BallotEntry[] | null
  /** Only present once the round is revealed. */
  reveal: {
    /** When the round was revealed (server time). Screens time the staged TV reveal from it. */
    startedAt: string | null
    answer: string
    sourceNote: string
    correctPlayers: string[]
    correctTags: PlayerTag[]
    options: RevealOption[]
    awards: RoundAward[]
  } | null
}

export interface GameState {
  serverNow: string
  room: {
    code: string
    status: 'lobby' | 'playing' | 'finished'
    demo: boolean
    bluffSeconds: number
    voteSeconds: number
    totalRounds: number
    currentRound: number
  }
  players: PublicPlayer[]
  round: PublicRound | null
  me: {
    id: string
    name: string
    profile: ProfileKey | null
    score: number
    submission: string | null
    isCorrect: boolean
    canVote: boolean
    votedOptionId: string | null
    ownOptionIds: string[]
  } | null
  /** True when a player token was sent but no longer matches a player (removed / reset). */
  tokenRejected?: boolean
}

export interface QuestionPlan {
  mode: 'random' | 'selected' | 'choice'
  queue: string[]
  favorites: string[]
  next: string | null
  revision: number
  previousTotal?: number
}

export interface HostState extends GameState {
  host: {
    answer: string | null
    sourceNote: string | null
    verified: boolean
    submissions: {
      id: string
      playerId: string
      playerName: string
      playerProfile: ProfileKey | null
      text: string
      isCorrect: boolean
      autoMatch: boolean
    }[]
    /** Host-only key for the locked ballot, same order as `round.ballot`. */
    ballotKey: { id: string; isTruth: boolean; authors: string[]; authorTags: PlayerTag[] }[] | null
    plan: QuestionPlan
    nextPrompt: string | null
    bankCount: number
    unverifiedCount: number
  }
}

export interface BankQuestion {
  id: string
  category: Category
  prompt: string
  answer: string
  sourceNote: string
  verified: boolean
  sortOrder: number
  used: boolean
}
