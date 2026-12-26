import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core'

/** One hosted game. The host token is only ever stored as a SHA-256 hash. */
export const rooms = pgTable('rooms', {
  id: uuid().primaryKey().defaultRandom(),
  code: text().notNull().unique(),
  hostTokenHash: text('host_token_hash').notNull(),
  status: text().notNull().default('lobby'), // lobby | playing | finished
  bluffSeconds: integer('bluff_seconds').notNull().default(60),
  voteSeconds: integer('vote_seconds').notNull().default(30),
  plan: jsonb('question_plan')
    .$type<import('../src/lib/types').QuestionPlan>()
    .notNull()
    .default({ mode: 'random', queue: [], favorites: [], next: null, revision: 0 }),
  totalRounds: integer('total_rounds').notNull().default(15),
  currentRound: integer('current_round').notNull().default(0),
  demo: boolean().notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

/** Host-only, per-room question bank. Never returned by public endpoints. */
export const bankQuestions = pgTable(
  'bank_questions',
  {
    id: uuid().primaryKey().defaultRandom(),
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    category: text().notNull(),
    prompt: text().notNull(),
    answer: text().notNull(),
    sourceNote: text('source_note').notNull().default(''),
    verified: boolean().notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('bank_questions_room_idx').on(t.roomId)],
)

export const players = pgTable(
  'players',
  {
    id: uuid().primaryKey().defaultRandom(),
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    nameKey: text('name_key').notNull(),
    tokenHash: text('token_hash').notNull(),
    isBot: boolean('is_bot').notNull().default(false),
    /** Claimed family profile (see PROFILES), or NULL for guests and demo bots. */
    profileKey: text('profile_key'),
    score: integer().notNull().default(0),
    joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique('players_room_name_uq').on(t.roomId, t.nameKey),
    // One claim per profile per room. NULLs (guests) never conflict.
    unique('players_room_profile_uq').on(t.roomId, t.profileKey),
    index('players_token_idx').on(t.tokenHash),
  ],
)

/** A played round. The prompt/answer are snapshotted so bank edits never alter history. */
export const rounds = pgTable(
  'rounds',
  {
    id: uuid().primaryKey().defaultRandom(),
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    roundNumber: integer('round_number').notNull(),
    questionId: uuid('question_id').references(() => bankQuestions.id, {
      onDelete: 'set null',
    }),
    category: text().notNull(),
    prompt: text().notNull(),
    answer: text().notNull(),
    sourceNote: text('source_note').notNull().default(''),
    multiplier: integer().notNull().default(1),
    phase: text().notNull().default('bluff'), // bluff | review | read | vote | reveal
    phaseEndsAt: timestamp('phase_ends_at', { withTimezone: true }),
    pausedRemainingMs: integer('paused_remaining_ms'),
    scoredAt: timestamp('scored_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('rounds_room_number_uq').on(t.roomId, t.roundNumber)],
)

export const submissions = pgTable(
  'submissions',
  {
    id: uuid().primaryKey().defaultRandom(),
    roundId: uuid('round_id')
      .notNull()
      .references(() => rounds.id, { onDelete: 'cascade' }),
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    text: text().notNull(),
    normalized: text().notNull(),
    isCorrect: boolean('is_correct').notNull().default(false),
    autoMatch: boolean('auto_match').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('submissions_round_player_uq').on(t.roundId, t.playerId)],
)

/** Shuffled ballot. `id` is a random opaque string; `isTruth` is never sent before reveal. */
export const ballotOptions = pgTable(
  'ballot_options',
  {
    id: text().primaryKey(),
    roundId: uuid('round_id')
      .notNull()
      .references(() => rounds.id, { onDelete: 'cascade' }),
    text: text().notNull(),
    isTruth: boolean('is_truth').notNull().default(false),
    authorIds: jsonb('author_ids').$type<string[]>().notNull().default([]),
    position: integer().notNull(),
  },
  (t) => [index('ballot_options_round_idx').on(t.roundId)],
)

export const votes = pgTable(
  'votes',
  {
    id: uuid().primaryKey().defaultRandom(),
    roundId: uuid('round_id')
      .notNull()
      .references(() => rounds.id, { onDelete: 'cascade' }),
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    optionId: text('option_id')
      .notNull()
      .references(() => ballotOptions.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('votes_round_player_uq').on(t.roundId, t.playerId)],
)

/** Ledger of awarded points. The unique key makes double-scoring impossible. */
export const scoreEvents = pgTable(
  'score_events',
  {
    id: uuid().primaryKey().defaultRandom(),
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    roundId: uuid('round_id')
      .notNull()
      .references(() => rounds.id, { onDelete: 'cascade' }),
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    reason: text().notNull(), // correct_answer | correct_vote | fooled
    points: integer().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('score_events_round_player_reason_uq').on(t.roundId, t.playerId, t.reason)],
)

/**
 * Finished games. "Play again" clears a room's rounds, so it first stores the whole game here as
 * one self-contained record (names included) that later changes to the room can't alter.
 */
export const savedGames = pgTable(
  'saved_games',
  {
    id: uuid().primaryKey().defaultRandom(),
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    record: jsonb().$type<import('../src/lib/game-record').GameRecord>().notNull(),
    savedAt: timestamp('saved_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('saved_games_room_idx').on(t.roomId)],
)
