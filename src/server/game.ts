import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/index.js'
import {
  ballotOptions,
  bankQuestions,
  players,
  rooms,
  rounds,
  savedGames,
  scoreEvents,
  submissions,
  votes,
} from '../../db/schema.js'
import {
  CATEGORIES,
  HOST_STEPS,
  PHASES,
  PROFILES,
  isReservedProfileName,
  ballotVisible,
  buildBallotDrafts,
  computeRoundScores,
  multiplierForRound,
  hostStepFor,
  normalizeAnswer,
  phaseAfterTimeout,
  pickNextQuestion,
  questionFor,
  shuffle,
  type Category,
  type Phase,
  type ProfileKey,
} from '@/lib/game-logic'
import { buildGameRecord, type GameRecord, type GameRecords } from '@/lib/game-record'
import type { BankQuestion, GameState, HostState, PublicRound, RoundAward } from '@/lib/types'
import { DEMO_BLUFFS, MOVIE_BLUFFS, matchesMovie, POSTERS, SEED_QUESTIONS } from './seed'
import {
  HttpError,
  cryptoRandomInt,
  hashToken,
  newOpaqueId,
  newRoomCode,
  newToken,
  normalizeCode,
  tokenMatches,
} from './security'

type Q = typeof db
type Room = typeof rooms.$inferSelect
type Round = typeof rounds.$inferSelect
type Player = typeof players.$inferSelect

const MAX_PLAYERS = 24
const ONLINE_WINDOW_MS = 30_000

// ---------- validation ----------

const cleanText = (max: number) =>
  z
    .string()
    .transform((s) =>
      s
        .replace(/\p{Cc}/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .pipe(z.string().min(1).max(max))

export const settingsSchema = z.object({
  bluffSeconds: z.number().int().min(15).max(300).optional(),
  voteSeconds: z.number().int().min(10).max(180).optional(),
  totalRounds: z.number().int().min(1).max(30).optional(),
})

export const createRoomSchema = z.object({
  demo: z.boolean().optional().default(false),
  bluffSeconds: z.number().int().min(15).max(300).optional().default(60),
  voteSeconds: z.number().int().min(10).max(180).optional().default(30),
})

/** Join either by claiming a family profile, or as a guest with a typed name. */
export const joinSchema = z.union([
  z.object({ profile: z.enum(PROFILES) }),
  z.object({ name: cleanText(24) }),
])
export const submitSchema = z.object({
  text: cleanText(140),
  title: cleanText(60).optional(),
  /** Sent by the phone itself when answers closed on something typed but not submitted. */
  late: z.boolean().optional(),
})
export const voteSchema = z.object({ optionId: z.string().min(4).max(40) })

export const bankItemSchema = z
  .object({
    category: z.enum(CATEGORIES),
    prompt: cleanText(200),
    answer: cleanText(200),
    sourceNote: z.string().max(600).optional().default(''),
    verified: z.boolean().optional().default(false),
  })
  .refine(
    (item) =>
      item.category !== 'Mystery Movie Posters' ||
      POSTERS.some((movie) => movie.prompt === item.prompt && movie.answer === item.answer),
    'Choose an existing poster question with its original title and storyline.',
  )

export const hostActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('plan'),
    mode: z.enum(['random', 'selected', 'choice']),
    queue: z.array(z.uuid()).max(30),
    favorites: z.array(z.uuid()).max(200),
    next: z.uuid().nullable(),
    revision: z.number().int().nonnegative(),
  }),
  z.object({ action: z.literal('start') }),
  // `from` (and `round`) make every step idempotent: a double-click or a stale tab can never
  // skip a phase, e.g. jump straight from review past READ ANSWERS into voting.
  z.object({
    action: z.literal('advance'),
    from: z.enum(PHASES).optional(),
    round: z.number().int().min(1).optional(),
  }),
  z.object({ action: z.literal('lockBallot'), round: z.number().int().min(1).optional() }),
  z.object({ action: z.literal('startVoting'), round: z.number().int().min(1).optional() }),
  z.object({ action: z.literal('pause') }),
  z.object({ action: z.literal('resume') }),
  z.object({ action: z.literal('addTime'), seconds: z.number().int().min(5).max(120) }),
  z.object({
    action: z.literal('setCorrect'),
    submissionId: z.uuid(),
    isCorrect: z.boolean(),
  }),
  z.object({ action: z.literal('settings'), settings: settingsSchema }),
  z.object({ action: z.literal('removePlayer'), playerId: z.uuid() }),
  z.object({ action: z.literal('rejoinLink'), playerId: z.uuid() }),
  z.object({ action: z.literal('addDemoPlayers') }),
  z.object({ action: z.literal('endGame') }),
  z.object({ action: z.literal('playAgain') }),
])
export type HostAction = z.infer<typeof hostActionSchema>

export function parse<T>(schema: z.ZodType<T>, data: unknown): T {
  const r = schema.safeParse(data)
  if (!r.success) {
    const issue = r.error.issues[0]
    const where = issue?.path?.length ? `${issue.path.join('.')}: ` : ''
    throw new HttpError(400, `Invalid input — ${where}${issue?.message ?? 'check your entry'}`)
  }
  return r.data
}

// ---------- room + auth ----------

async function findRoom(q: Q, rawCode: string, lock = false): Promise<Room> {
  const code = normalizeCode(rawCode)
  const base = q.select().from(rooms).where(eq(rooms.code, code))
  const [room] = lock ? await base.for('update') : await base
  if (!room) throw new HttpError(404, 'Room not found. Check the code and try again.')
  return room
}

function requireHost(room: Room, token: string | null) {
  if (!tokenMatches(token, room.hostTokenHash)) {
    throw new HttpError(401, 'Host controls need this room’s secret host token.')
  }
}

async function findPlayer(q: Q, room: Room, token: string | null): Promise<Player | null> {
  if (!token) return null
  const [p] = await q
    .select()
    .from(players)
    .where(and(eq(players.roomId, room.id), eq(players.tokenHash, hashToken(token))))
  return p ?? null
}

async function requirePlayer(q: Q, room: Room, token: string | null): Promise<Player> {
  const p = await findPlayer(q, room, token)
  if (!p) throw new HttpError(401, 'You are not in this room yet. Join with your name first.')
  return p
}

async function currentRound(q: Q, room: Room): Promise<Round | null> {
  if (room.currentRound <= 0) return null
  const [r] = await q
    .select()
    .from(rounds)
    .where(and(eq(rounds.roomId, room.id), eq(rounds.roundNumber, room.currentRound)))
  return r ?? null
}

// The local PGlite adapter shares one connection across requests. Keep each
// transaction intact there. Deployed Postgres uses independent connections.
let devQueue = Promise.resolve()
function tx<T>(fn: (q: Q) => Promise<T>): Promise<T> {
  const run = () => db.transaction((t) => fn(t as unknown as Q))
  if (!import.meta.env.DEV) return run()
  const result = devQueue.then(run)
  devQueue = result.then(
    () => undefined,
    () => undefined,
  )
  return result
}

async function touchRoom(q: Q, room: Room, patch: Partial<Room> = {}) {
  await q
    .update(rooms)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(rooms.id, room.id))
}

// ---------- create / join ----------

export async function createRoom(input: z.infer<typeof createRoomSchema>) {
  const hostToken = newToken()
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = newRoomCode()
    try {
      return await tx(async (q) => {
        const [room] = await q
          .insert(rooms)
          .values({
            code,
            hostTokenHash: hashToken(hostToken),
            demo: input.demo,
            bluffSeconds: input.bluffSeconds,
            voteSeconds: input.voteSeconds,
          })
          .returning()
        await q.insert(bankQuestions).values(
          shuffle(SEED_QUESTIONS, cryptoRandomInt).map((s, i) => ({
            roomId: room.id,
            category: s.category,
            prompt: s.prompt,
            answer: s.answer,
            sourceNote: s.sourceNote,
            verified: true,
            sortOrder: i,
          })),
        )
        if (input.demo) await insertDemoBots(q, room)
        return { code: room.code, hostToken }
      })
    } catch (err) {
      if (String((err as Error)?.message ?? err).includes('rooms_code_unique')) continue
      const e = err as { code?: string; cause?: { code?: string } }
      if (e?.code === '23505' || e?.cause?.code === '23505') continue
      throw err
    }
  }
  throw new HttpError(503, 'Could not create a room right now. Please try again.')
}

async function insertDemoBots(q: Q, room: Room) {
  const names = ['Demo Elf Jingle', 'Demo Elf Tinsel', 'Demo Elf Sprocket']
  await q
    .insert(players)
    .values(
      names.map((name) => ({
        roomId: room.id,
        name,
        nameKey: name.toLowerCase(),
        tokenHash: hashToken(newToken()),
        isBot: true,
      })),
    )
    .onConflictDoNothing()
}

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string }; message?: string }
  return (
    e?.code === '23505' ||
    e?.cause?.code === '23505' ||
    /unique|duplicate/i.test(String(e?.message))
  )
}

export async function joinRoom(code: string, rawBody: unknown, existingToken: string | null) {
  const body = parse(joinSchema, rawBody)
  const profile: ProfileKey | null = 'profile' in body ? body.profile : null
  const name = profile ?? ('name' in body ? body.name : '')
  try {
    return await joinTx(code, name, profile, existingToken)
  } catch (err) {
    // Two phones racing for the same profile: the room lock serializes them, and the unique
    // key on (room_id, profile_key) is the last line of defence.
    if (!(err instanceof HttpError) && isUniqueViolation(err)) {
      throw new HttpError(
        409,
        profile ? `${profile} was just claimed on another phone.` : 'That name is already playing.',
      )
    }
    throw err
  }
}

async function joinTx(
  code: string,
  name: string,
  profile: ProfileKey | null,
  existingToken: string | null,
) {
  return tx(async (q) => {
    const room = await findRoom(q, code, true)
    const existing = await findPlayer(q, room, existingToken)
    // Secure reconnect: a valid token always returns the same player (no second claim).
    if (existing) {
      return {
        playerId: existing.id,
        playerToken: existingToken!,
        name: existing.name,
        profile: (existing.profileKey as ProfileKey | null) ?? null,
      }
    }
    if (!profile && isReservedProfileName(name)) {
      throw new HttpError(
        409,
        `“${name}” is a family profile — tap their portrait instead, or add a last initial.`,
      )
    }
    if (profile) {
      const [claimed] = await q
        .select({ id: players.id })
        .from(players)
        .where(and(eq(players.roomId, room.id), eq(players.profileKey, profile)))
      if (claimed) {
        throw new HttpError(
          409,
          `${profile} is already playing in this room. If that’s you on a new phone, ask the host for a rejoin link.`,
        )
      }
    }
    const nameKey = name.toLowerCase()
    const [count] = await q
      .select({ n: sql<number>`count(*)::int` })
      .from(players)
      .where(eq(players.roomId, room.id))
    if ((count?.n ?? 0) >= MAX_PLAYERS) throw new HttpError(409, 'This room is full.')
    const [taken] = await q
      .select({ id: players.id })
      .from(players)
      .where(and(eq(players.roomId, room.id), eq(players.nameKey, nameKey)))
    if (taken) {
      throw new HttpError(
        409,
        'That name is already playing. Pick another, or ask the host for a rejoin link.',
      )
    }
    const playerToken = newToken()
    const [p] = await q
      .insert(players)
      .values({
        roomId: room.id,
        name,
        nameKey,
        profileKey: profile,
        tokenHash: hashToken(playerToken),
      })
      .returning()
    await touchRoom(q, room)
    return { playerId: p.id, playerToken, name: p.name, profile }
  })
}

// ---------- phase transitions (always called inside a tx with the room locked) ----------

async function startRound(q: Q, room: Room, roundNumber: number) {
  const bank = await q
    .select({
      id: bankQuestions.id,
      category: bankQuestions.category,
      sortOrder: bankQuestions.sortOrder,
      prompt: bankQuestions.prompt,
      answer: bankQuestions.answer,
      sourceNote: bankQuestions.sourceNote,
    })
    .from(bankQuestions)
    .where(eq(bankQuestions.roomId, room.id))
  const used = await q
    .select({ qid: rounds.questionId })
    .from(rounds)
    .where(eq(rounds.roomId, room.id))
  const usedIds = new Set(used.map((u) => u.qid).filter((x): x is string => !!x))
  const { plan } = room
  const wanted = plan.mode === 'selected' ? plan.queue[roundNumber - 1] : plan.next
  const next =
    roundNumber > room.totalRounds
      ? null
      : plan.mode === 'random'
        ? pickNextQuestion(
            shuffle(bank, cryptoRandomInt).map((item, sortOrder) => ({ ...item, sortOrder })),
            usedIds,
            roundNumber,
          )
        : bank.find((item) => item.id === wanted && !usedIds.has(item.id))
  if (!next && roundNumber <= room.totalRounds && plan.mode !== 'random') {
    throw new HttpError(409, 'Choose an unused question in the Question bank first.')
  }
  if (!next) {
    await q
      .update(rooms)
      .set({ status: 'finished', updatedAt: new Date() })
      .where(and(eq(rooms.id, room.id), eq(rooms.currentRound, roundNumber - 1)))
    return
  }
  // Claim the round number first: a duplicate/concurrent request becomes a no-op.
  const claimed = await q
    .update(rooms)
    .set({
      status: 'playing',
      currentRound: roundNumber,
      updatedAt: new Date(),
      ...(plan.mode === 'choice'
        ? { plan: { ...plan, next: null, revision: plan.revision + 1 } }
        : {}),
    })
    .where(
      and(
        eq(rooms.id, room.id),
        eq(rooms.currentRound, roundNumber - 1),
        sql`${rooms.status} <> 'finished'`,
      ),
    )
    .returning({ id: rooms.id })
  if (!claimed.length) return
  const [round] = await q
    .insert(rounds)
    .values({
      roomId: room.id,
      roundNumber,
      questionId: next.id,
      category: next.category,
      prompt: next.prompt,
      answer: next.answer,
      sourceNote: next.sourceNote,
      multiplier: multiplierForRound(roundNumber, room.totalRounds),
      phase: 'bluff',
      phaseEndsAt: new Date(Date.now() + room.bluffSeconds * 1000),
    })
    .onConflictDoNothing()
    .returning()
  if (!round) return

  if (room.demo) {
    const bots = await q
      .select()
      .from(players)
      .where(and(eq(players.roomId, room.id), eq(players.isBot, true)))
    const picks = shuffle(
      round.category === 'Mystery Movie Posters' ? MOVIE_BLUFFS : DEMO_BLUFFS,
      cryptoRandomInt,
    )
    if (bots.length) {
      await q
        .insert(submissions)
        .values(
          bots.map((b, i) => ({
            roundId: round.id,
            playerId: b.id,
            text: picks[i % picks.length],
            normalized: normalizeAnswer(picks[i % picks.length]),
          })),
        )
        .onConflictDoNothing()
    }
  }
}

async function toReview(q: Q, round: Round) {
  await q
    .update(rounds)
    .set({ phase: 'review', phaseEndsAt: null, pausedRemainingMs: null })
    .where(and(eq(rounds.id, round.id), eq(rounds.phase, 'bluff')))
}

/**
 * review → read. Locks the ballot: builds it from the submissions (approved answers excluded),
 * shuffles it ONCE with a crypto Fisher–Yates, and stores the order (`position`) with random
 * opaque ids. Every device then renders the same stored order with the same letters.
 * The read phase is untimed (phase_ends_at NULL), so nothing — polling, reconnects, tick() —
 * can move it on; only the host's startVoting does.
 */
async function lockBallot(q: Q, round: Round) {
  const claimed = await q
    .update(rounds)
    .set({ phase: 'read', phaseEndsAt: null, pausedRemainingMs: null })
    .where(and(eq(rounds.id, round.id), eq(rounds.phase, 'review')))
    .returning({ id: rounds.id })
  if (!claimed.length) return
  const existing = await q
    .select({ id: ballotOptions.id })
    .from(ballotOptions)
    .where(eq(ballotOptions.roundId, round.id))
  if (existing.length) return // already locked: never reshuffle
  const subs = await q.select().from(submissions).where(eq(submissions.roundId, round.id))
  const drafts = shuffle(buildBallotDrafts(round.answer, subs), cryptoRandomInt)
  await q.insert(ballotOptions).values(
    drafts.map((d, i) => ({
      id: newOpaqueId(),
      roundId: round.id,
      text: d.text,
      isTruth: d.isTruth,
      authorIds: d.authorIds,
      position: i,
    })),
  )
}

/** read → vote. Keeps the locked order and starts the full configured vote timer now. */
async function startVoting(q: Q, room: Room, round: Round) {
  const claimed = await q
    .update(rounds)
    .set({
      phase: 'vote',
      phaseEndsAt: new Date(Date.now() + room.voteSeconds * 1000),
      pausedRemainingMs: null,
    })
    .where(and(eq(rounds.id, round.id), eq(rounds.phase, 'read')))
    .returning({ id: rounds.id })
  if (!claimed.length) return
  const opts = await q
    .select()
    .from(ballotOptions)
    .where(eq(ballotOptions.roundId, round.id))
    .orderBy(asc(ballotOptions.position))

  if (room.demo) {
    const correct = await q
      .select({ pid: submissions.playerId })
      .from(submissions)
      .where(and(eq(submissions.roundId, round.id), eq(submissions.isCorrect, true)))
    const correctSet = new Set(correct.map((c) => c.pid))
    const bots = await q
      .select()
      .from(players)
      .where(and(eq(players.roomId, room.id), eq(players.isBot, true)))
    for (const b of bots) {
      if (correctSet.has(b.id)) continue
      const choices = opts.filter((o) => !o.authorIds.includes(b.id))
      if (!choices.length) continue
      const pick = choices[cryptoRandomInt(choices.length)]
      await q
        .insert(votes)
        .values({ roundId: round.id, playerId: b.id, optionId: pick.id })
        .onConflictDoNothing()
    }
  }
  await maybeFinishVoting(q, room, { ...round, phase: 'vote' })
}

/** Award points exactly once. The scored_at claim plus the ledger's unique key prevent duplicates. */
async function toReveal(q: Q, room: Room, round: Round) {
  const claimed = await q
    .update(rounds)
    .set({ phase: 'reveal', phaseEndsAt: null, pausedRemainingMs: null, scoredAt: new Date() })
    .where(and(eq(rounds.id, round.id), eq(rounds.phase, 'vote'), isNull(rounds.scoredAt)))
    .returning({ id: rounds.id })
  if (!claimed.length) return
  const subs = await q.select().from(submissions).where(eq(submissions.roundId, round.id))
  const opts = await q.select().from(ballotOptions).where(eq(ballotOptions.roundId, round.id))
  const vs = await q.select().from(votes).where(eq(votes.roundId, round.id))
  // A removed player can still be listed in a ballot option's author_ids. Skip their awards,
  // or the score_events foreign key fails and the round can never be revealed.
  const present = new Set(
    (await q.select({ id: players.id }).from(players).where(eq(players.roomId, room.id))).map(
      (p) => p.id,
    ),
  )
  const awards = computeRoundScores({
    correctPlayerIds: subs.filter((s) => s.isCorrect).map((s) => s.playerId),
    options: opts,
    votes: vs,
    multiplier: round.multiplier,
  }).filter((a) => present.has(a.playerId))
  if (awards.length) {
    await q
      .insert(scoreEvents)
      .values(awards.map((a) => ({ ...a, roomId: room.id, roundId: round.id })))
      .onConflictDoNothing()
  }
  await recomputeScores(q, room)
}

async function recomputeScores(q: Q, room: Room) {
  await q.execute(sql`
    UPDATE players p SET score = COALESCE(
      (SELECT SUM(e.points) FROM score_events e WHERE e.player_id = p.id), 0)
    WHERE p.room_id = ${room.id}
  `)
}

async function maybeFinishBluffing(q: Q, room: Room, round: Round) {
  if (round.phase !== 'bluff') return
  const [{ total }] = await q
    .select({ total: sql<number>`count(*)::int` })
    .from(players)
    .where(eq(players.roomId, room.id))
  const [{ done }] = await q
    .select({ done: sql<number>`count(*)::int` })
    .from(submissions)
    .where(eq(submissions.roundId, round.id))
  if (total > 0 && done >= total) await toReview(q, round)
}

async function maybeFinishVoting(q: Q, room: Room, round: Round) {
  if (round.phase !== 'vote') return
  const all = await q.select({ id: players.id }).from(players).where(eq(players.roomId, room.id))
  const correct = await q
    .select({ pid: submissions.playerId })
    .from(submissions)
    .where(and(eq(submissions.roundId, round.id), eq(submissions.isCorrect, true)))
  const correctSet = new Set(correct.map((c) => c.pid))
  const eligible = all.filter((p) => !correctSet.has(p.id)).length
  const [{ done }] = await q
    .select({ done: sql<number>`count(*)::int` })
    .from(votes)
    .where(eq(votes.roundId, round.id))
  if (done >= eligible) await toReveal(q, room, round)
}

/** Lazily advance phases whose timer ran out. Cheap read first, lock only if needed. */
async function tick(code: string) {
  const room = await findRoom(db, code)
  if (room.status !== 'playing') return
  const round = await currentRound(db, room)
  if (!round || !round.phaseEndsAt || round.pausedRemainingMs != null) return
  if (round.phaseEndsAt.getTime() > Date.now()) return
  await tx(async (q) => {
    const r2 = await findRoom(q, code, true)
    const cur = await currentRound(q, r2)
    if (!cur || cur.id !== round.id || !cur.phaseEndsAt || cur.pausedRemainingMs != null) return
    if (cur.phaseEndsAt.getTime() > Date.now()) return
    // Only timed phases expire. review / read / reveal always wait for the host.
    const next = phaseAfterTimeout(cur.phase as Phase)
    if (next === 'review') await toReview(q, cur)
    else if (next === 'reveal') await toReveal(q, r2, cur)
  })
}

// ---------- player actions ----------

export async function submitAnswer(code: string, token: string | null, body: unknown) {
  const input = parse(submitSchema, body)
  return tx(async (q) => {
    const room = await findRoom(q, code, true)
    const player = await requirePlayer(q, room, token)
    const round = await currentRound(q, room)
    // Until the ballot is locked, a phone may still hand in what its player had typed in time.
    if (!round || (round.phase !== 'bluff' && !(input.late && round.phase === 'review'))) {
      throw new HttpError(409, 'Answers are closed.')
    }
    const open =
      round.phase === 'bluff' &&
      (round.pausedRemainingMs != null ||
        !round.phaseEndsAt ||
        round.phaseEndsAt.getTime() >= Date.now())
    if (input.late) {
      // Still open after all (the host added time): the player is still writing.
      if (open) return { ok: true, late: 'early' as const }
      const [sent] = await q
        .select({ id: submissions.id })
        .from(submissions)
        .where(and(eq(submissions.roundId, round.id), eq(submissions.playerId, player.id)))
      if (sent) return { ok: true, late: 'kept' as const }
    } else if (!open) {
      throw new HttpError(409, 'Time’s up — answers are closed.')
    }
    const movie = round.category === 'Mystery Movie Posters'
    if (
      movie &&
      (!input.title ||
        input.title.includes(' — ') ||
        !normalizeAnswer(input.title) ||
        !normalizeAnswer(input.text))
    ) {
      throw new HttpError(400, 'Enter both a movie title and a storyline.')
    }
    const text = movie ? `${input.title} — ${input.text}` : input.text
    const normalized = normalizeAnswer(text)
    if (!normalized) throw new HttpError(400, 'Please write a real answer.')
    const exact = movie
      ? matchesMovie(round.prompt, input.title!, input.text)
      : normalized === normalizeAnswer(round.answer)
    const [previous] = await q
      .select({ normalized: submissions.normalized, isCorrect: submissions.isCorrect })
      .from(submissions)
      .where(and(eq(submissions.roundId, round.id), eq(submissions.playerId, player.id)))
    if (previous && previous.normalized === normalized) {
      // Same answer again (a retry or a re-confirm): keep the host's approval and the
      // original submit time. Only the exact wording is refreshed.
      await q
        .update(submissions)
        .set({ text, isCorrect: previous.isCorrect || exact, autoMatch: exact })
        .where(and(eq(submissions.roundId, round.id), eq(submissions.playerId, player.id)))
    } else {
      // New answer: a host approval of the old words no longer applies.
      await q
        .insert(submissions)
        .values({
          roundId: round.id,
          playerId: player.id,
          text,
          normalized,
          isCorrect: exact,
          autoMatch: exact,
        })
        .onConflictDoUpdate({
          target: [submissions.roundId, submissions.playerId],
          set: { text, normalized, isCorrect: exact, autoMatch: exact, createdAt: new Date() },
        })
    }
    await maybeFinishBluffing(q, room, round)
    await touchRoom(q, room)
    return input.late ? { ok: true, late: 'saved' as const } : { ok: true }
  })
}

// Anti-cheat: a phone that leaves the game page while answers or votes are open signs its
// player out (the client decides when; see useLeaveGuard in play.$code.tsx). The token is
// replaced with one nobody holds, so only a host rejoin link gets them back in. Their name,
// profile, answers, votes and score all stay.
export async function signOutPlayer(code: string, token: string | null) {
  return tx(async (q) => {
    const room = await findRoom(q, code, true)
    const player = await requirePlayer(q, room, token)
    await q
      .update(players)
      .set({ tokenHash: hashToken(newToken()) })
      .where(eq(players.id, player.id))
    return { ok: true }
  })
}

export async function castVote(code: string, token: string | null, body: unknown) {
  const { optionId } = parse(voteSchema, body)
  return tx(async (q) => {
    const room = await findRoom(q, code, true)
    const player = await requirePlayer(q, room, token)
    const round = await currentRound(q, room)
    if (round?.phase === 'read' || round?.phase === 'review') {
      throw new HttpError(409, 'Voting hasn’t started yet — listen to the answers first.')
    }
    if (!round || round.phase !== 'vote') throw new HttpError(409, 'Voting is closed.')
    if (
      round.pausedRemainingMs == null &&
      round.phaseEndsAt &&
      round.phaseEndsAt.getTime() < Date.now()
    ) {
      throw new HttpError(409, 'Time’s up — voting is closed.')
    }
    const [mine] = await q
      .select()
      .from(submissions)
      .where(and(eq(submissions.roundId, round.id), eq(submissions.playerId, player.id)))
    if (mine?.isCorrect) {
      throw new HttpError(409, 'You already found the real answer, so you sit this vote out.')
    }
    const [opt] = await q
      .select()
      .from(ballotOptions)
      .where(and(eq(ballotOptions.id, optionId), eq(ballotOptions.roundId, round.id)))
    if (!opt) throw new HttpError(400, 'That choice is not on this ballot.')
    if (opt.authorIds.includes(player.id)) {
      throw new HttpError(400, 'Nice try — you can’t vote for your own answer.')
    }
    const inserted = await q
      .insert(votes)
      .values({ roundId: round.id, playerId: player.id, optionId: opt.id })
      .onConflictDoNothing()
      .returning({ id: votes.id })
    if (!inserted.length) throw new HttpError(409, 'Your vote is already locked in.')
    await maybeFinishVoting(q, room, round)
    await touchRoom(q, room)
    return { ok: true }
  })
}

// ---------- host actions ----------

export async function hostAction(code: string, token: string | null, body: unknown) {
  const action = parse(hostActionSchema, body)
  return tx(async (q) => {
    const room = await findRoom(q, code, true)
    requireHost(room, token)
    const round = await currentRound(q, room)
    const now = Date.now()

    switch (action.action) {
      case 'plan': {
        const { mode, queue, favorites, next, revision } = action
        if (revision !== room.plan.revision)
          throw new HttpError(409, 'Choices changed. Refresh and try again.')
        if (
          room.status !== 'lobby' &&
          (mode !== room.plan.mode || queue.join() !== room.plan.queue.join())
        ) {
          throw new HttpError(409, 'Set the mode and order in the lobby.')
        }
        if (new Set(queue).size !== queue.length || new Set(favorites).size !== favorites.length)
          throw new HttpError(400, 'Remove duplicate questions.')
        const ids = new Set(
          (
            await q
              .select({ id: bankQuestions.id })
              .from(bankQuestions)
              .where(eq(bankQuestions.roomId, room.id))
          ).map((row) => row.id),
        )
        if ([...queue, ...favorites, ...(next ? [next] : [])].some((id) => !ids.has(id)))
          throw new HttpError(409, 'Question unavailable. Refresh the bank.')
        if (next) {
          const used = await q
            .select({ id: rounds.questionId })
            .from(rounds)
            .where(eq(rounds.roomId, room.id))
          if (mode !== 'choice' || used.some((row) => row.id === next))
            throw new HttpError(409, 'Choose an unused question.')
        }
        const previousTotal =
          room.plan.mode === 'selected' ? (room.plan.previousTotal ?? 15) : room.totalRounds
        await touchRoom(q, room, {
          plan: { mode, queue, favorites, next, revision: revision + 1, previousTotal },
          totalRounds: mode === 'selected' ? queue.length || previousTotal : previousTotal,
        })
        return { ok: true }
      }
      case 'start': {
        if (room.plan.mode === 'selected' && !room.plan.queue.length)
          throw new HttpError(409, 'Select at least one question first.')

        if (room.status !== 'lobby') throw new HttpError(409, 'The game already started.')
        const [{ n }] = await q
          .select({ n: sql<number>`count(*)::int` })
          .from(players)
          .where(eq(players.roomId, room.id))
        if (n < 2) throw new HttpError(409, 'You need at least 2 players to start.')
        await startRound(q, room, 1)
        return { ok: true }
      }
      case 'advance':
      case 'lockBallot':
      case 'startVoting': {
        if (room.status !== 'playing' || !round) throw new HttpError(409, 'Nothing to advance.')
        const phase = round.phase as Phase
        // A stale click (different round or phase) is a harmless no-op, never a skipped phase.
        if (action.round != null && action.round !== round.roundNumber)
          return { ok: true, noop: true }
        if (action.action === 'advance' && action.from && action.from !== phase) {
          return { ok: true, noop: true }
        }
        if (action.action !== 'advance') {
          const need = HOST_STEPS[action.action].from
          if (phase !== need) {
            const done = PHASES.indexOf(phase) > PHASES.indexOf(need)
            if (done) return { ok: true, noop: true }
            throw new HttpError(
              409,
              action.action === 'lockBallot'
                ? 'Close answers before locking the ballot.'
                : 'Lock the ballot and read the answers before starting the vote.',
            )
          }
        }
        const step = hostStepFor(phase)
        if (step === 'closeAnswers') await toReview(q, round)
        else if (step === 'lockBallot') await lockBallot(q, round)
        else if (step === 'startVoting') await startVoting(q, room, round)
        else if (step === 'reveal') await toReveal(q, room, round)
        else await startRound(q, room, round.roundNumber + 1)
        await touchRoom(q, room)
        return { ok: true }
      }
      case 'pause': {
        if (!round?.phaseEndsAt || round.pausedRemainingMs != null) {
          throw new HttpError(409, 'There is no running timer to pause.')
        }
        await q
          .update(rounds)
          .set({ pausedRemainingMs: Math.max(0, round.phaseEndsAt.getTime() - now) })
          .where(eq(rounds.id, round.id))
        return { ok: true }
      }
      case 'resume': {
        if (!round || round.pausedRemainingMs == null) throw new HttpError(409, 'Not paused.')
        await q
          .update(rounds)
          .set({
            phaseEndsAt: new Date(now + Math.max(3000, round.pausedRemainingMs)),
            pausedRemainingMs: null,
          })
          .where(eq(rounds.id, round.id))
        return { ok: true }
      }
      case 'addTime': {
        if (!round?.phaseEndsAt) throw new HttpError(409, 'There is no timer running.')
        const ms = action.seconds * 1000
        if (round.pausedRemainingMs != null) {
          await q
            .update(rounds)
            .set({ pausedRemainingMs: round.pausedRemainingMs + ms })
            .where(eq(rounds.id, round.id))
        } else {
          const base = Math.max(now, round.phaseEndsAt.getTime())
          await q
            .update(rounds)
            .set({ phaseEndsAt: new Date(base + ms) })
            .where(eq(rounds.id, round.id))
        }
        return { ok: true }
      }
      case 'setCorrect': {
        if (!round || (round.phase !== 'review' && round.phase !== 'bluff')) {
          throw new HttpError(
            409,
            'The ballot is locked — answers can only be approved before that.',
          )
        }
        const [sub] = await q
          .select()
          .from(submissions)
          .where(and(eq(submissions.id, action.submissionId), eq(submissions.roundId, round.id)))
        if (!sub) throw new HttpError(404, 'Submission not found.')
        if (sub.autoMatch && !action.isCorrect) {
          throw new HttpError(409, 'That one matches the real answer exactly, so it stays correct.')
        }
        await q
          .update(submissions)
          .set({ isCorrect: action.isCorrect })
          .where(eq(submissions.id, sub.id))
        return { ok: true }
      }
      case 'settings': {
        const s = action.settings
        if (
          s.totalRounds != null &&
          room.plan.mode === 'selected' &&
          s.totalRounds !== room.totalRounds
        )
          throw new HttpError(409, 'The selected questions set the round count.')
        if (s.totalRounds != null && room.status !== 'lobby') {
          throw new HttpError(409, 'Round count can only change before the game starts.')
        }
        await touchRoom(q, room, {
          ...(s.bluffSeconds != null ? { bluffSeconds: s.bluffSeconds } : {}),
          ...(s.voteSeconds != null ? { voteSeconds: s.voteSeconds } : {}),
          ...(s.totalRounds != null ? { totalRounds: s.totalRounds } : {}),
        })
        return { ok: true }
      }
      case 'removePlayer': {
        await q
          .delete(players)
          .where(and(eq(players.id, action.playerId), eq(players.roomId, room.id)))
        await recomputeScores(q, room)
        if (round) {
          await maybeFinishBluffing(q, room, round)
          await maybeFinishVoting(q, room, round)
        }
        return { ok: true }
      }
      case 'rejoinLink': {
        const playerToken = newToken()
        const updated = await q
          .update(players)
          .set({ tokenHash: hashToken(playerToken) })
          .where(
            and(
              eq(players.id, action.playerId),
              eq(players.roomId, room.id),
              eq(players.isBot, false),
            ),
          )
          .returning({ id: players.id })
        if (!updated.length) throw new HttpError(404, 'Player not found.')
        return { playerToken }
      }
      case 'addDemoPlayers': {
        if (!room.demo) throw new HttpError(409, 'Demo players are only allowed in demo rooms.')
        await insertDemoBots(q, room)
        return { ok: true }
      }
      case 'endGame': {
        await touchRoom(q, room, { status: 'finished' })
        return { ok: true }
      }
      case 'playAgain': {
        // Clearing the rounds deletes every answer, vote and point, so keep a copy first.
        const record = await readGameRecord(q, room)
        if (record) await q.insert(savedGames).values({ roomId: room.id, record })
        await q.delete(rounds).where(eq(rounds.roomId, room.id))
        await q.update(players).set({ score: 0 }).where(eq(players.roomId, room.id))
        await touchRoom(q, room, {
          status: 'lobby',
          currentRound: 0,
          plan: { ...room.plan, next: null, revision: room.plan.revision + 1 },
        })
        return { ok: true }
      }
    }
  })
}

// ---------- state ----------

async function buildState(q: Q, room: Room, me: Player | null): Promise<GameState> {
  const now = Date.now()
  const plist = await q
    .select()
    .from(players)
    .where(eq(players.roomId, room.id))
    .orderBy(asc(players.joinedAt))
  const nameOf = new Map(plist.map((p) => [p.id, p.name]))
  const profileOf = new Map(plist.map((p) => [p.id, (p.profileKey as ProfileKey | null) ?? null]))
  const round = await currentRound(q, room)

  let pubRound: PublicRound | null = null
  let meExtra: GameState['me'] = null

  if (round) {
    const phase = round.phase as Phase
    const subs = await q
      .select({
        playerId: submissions.playerId,
        text: submissions.text,
        isCorrect: submissions.isCorrect,
      })
      .from(submissions)
      .where(eq(submissions.roundId, round.id))
    const vs = await q
      .select({ playerId: votes.playerId, optionId: votes.optionId })
      .from(votes)
      .where(eq(votes.roundId, round.id))
    const showBallot = ballotVisible(phase)
    const opts = showBallot
      ? await q
          .select()
          .from(ballotOptions)
          .where(eq(ballotOptions.roundId, round.id))
          .orderBy(asc(ballotOptions.position))
      : []
    const correctIds = new Set(subs.filter((s) => s.isCorrect).map((s) => s.playerId))
    const afterReview = ballotVisible(phase)

    let reveal: PublicRound['reveal'] = null
    if (phase === 'reveal') {
      const events = await q.select().from(scoreEvents).where(eq(scoreEvents.roundId, round.id))
      const byPlayer = new Map<string, RoundAward>()
      for (const e of events) {
        const a = byPlayer.get(e.playerId) ?? {
          playerId: e.playerId,
          name: nameOf.get(e.playerId) ?? 'Former player',
          profile: profileOf.get(e.playerId) ?? null,
          points: 0,
          reasons: [],
        }
        a.points += e.points
        a.reasons.push({
          reason: e.reason as RoundAward['reasons'][number]['reason'],
          points: e.points,
        })
        byPlayer.set(e.playerId, a)
      }
      // Authorship is only ever attached here, after the round is revealed.
      const tag = (id: string) => ({
        id,
        name: nameOf.get(id) ?? 'Former player',
        profile: profileOf.get(id) ?? null,
      })
      reveal = {
        startedAt: round.scoredAt ? round.scoredAt.toISOString() : null,
        answer: round.answer,
        sourceNote: round.sourceNote,
        correctPlayers: [...correctIds].map((id) => nameOf.get(id) ?? 'Former player'),
        correctTags: [...correctIds].map(tag),
        options: opts.map((o) => {
          const voterIds = vs.filter((v) => v.optionId === o.id).map((v) => v.playerId)
          return {
            id: o.id,
            text: o.text,
            isTruth: o.isTruth,
            authors: o.authorIds.map((id) => nameOf.get(id) ?? 'Former player'),
            voters: voterIds.map((id) => nameOf.get(id) ?? 'Former player'),
            authorTags: o.authorIds.map(tag),
            voterTags: voterIds.map(tag),
          }
        }),
        awards: [...byPlayer.values()].sort((a, b) => b.points - a.points),
      }
    }

    const poster =
      round.category === 'Mystery Movie Posters'
        ? POSTERS.find((movie) => movie.prompt === round.prompt)
        : undefined
    pubRound = {
      number: round.roundNumber,
      category: round.category as Category,
      prompt: poster && !reveal ? 'Mystery Movie' : round.prompt,
      poster: reveal ? poster?.original : poster?.clue,
      question: poster && reveal ? '' : questionFor(round.category as Category, round.prompt),
      multiplier: round.multiplier,
      isFinal: round.roundNumber === room.totalRounds,
      phase,
      endsAt: round.phaseEndsAt ? round.phaseEndsAt.toISOString() : null,
      pausedRemainingMs: round.pausedRemainingMs,
      submittedPlayerIds: subs.map((s) => s.playerId),
      votedPlayerIds: vs.map((v) => v.playerId),
      eligibleVoterCount: afterReview ? plist.filter((p) => !correctIds.has(p.id)).length : null,
      ballot: showBallot ? opts.map((o) => ({ id: o.id, text: o.text })) : null,
      reveal,
    }

    if (me) {
      const mySub = subs.find((s) => s.playerId === me.id)
      const myVote = vs.find((v) => v.playerId === me.id)
      const isCorrect = afterReview && !!mySub?.isCorrect
      meExtra = {
        id: me.id,
        name: me.name,
        profile: (me.profileKey as ProfileKey | null) ?? null,
        score: me.score,
        submission: mySub?.text ?? null,
        isCorrect,
        canVote: phase === 'vote' && !isCorrect && !myVote,
        votedOptionId: myVote?.optionId ?? null,
        ownOptionIds: opts.filter((o) => o.authorIds.includes(me.id)).map((o) => o.id),
      }
    }
  }
  if (me && !meExtra) {
    meExtra = {
      id: me.id,
      name: me.name,
      profile: (me.profileKey as ProfileKey | null) ?? null,
      score: me.score,
      submission: null,
      isCorrect: false,
      canVote: false,
      votedOptionId: null,
      ownOptionIds: [],
    }
  }

  return {
    serverNow: new Date(now).toISOString(),
    room: {
      code: room.code,
      status: room.status as GameState['room']['status'],
      demo: room.demo,
      bluffSeconds: room.bluffSeconds,
      voteSeconds: room.voteSeconds,
      totalRounds: room.totalRounds,
      currentRound: room.currentRound,
    },
    players: plist.map((p) => ({
      id: p.id,
      name: p.name,
      profile: (p.profileKey as ProfileKey | null) ?? null,
      score: p.score,
      isBot: p.isBot,
      online: p.isBot || now - p.lastSeenAt.getTime() < ONLINE_WINDOW_MS,
    })),
    round: pubRound,
    me: meExtra,
  }
}

export async function getPublicState(code: string, playerToken: string | null) {
  await tick(code)
  const room = await findRoom(db, code)
  const me = await findPlayer(db, room, playerToken)
  if (me && Date.now() - me.lastSeenAt.getTime() > 10_000) {
    await db.update(players).set({ lastSeenAt: new Date() }).where(eq(players.id, me.id))
  }
  const state = await buildState(db, room, me)
  return { ...state, tokenRejected: !!playerToken && !me }
}

export async function getHostState(code: string, token: string | null): Promise<HostState> {
  const pre = await findRoom(db, code)
  requireHost(pre, token)
  await tick(code)
  const room = await findRoom(db, code)
  const base = await buildState(db, room, null)
  const round = await currentRound(db, room)
  const bank = await db
    .select({
      id: bankQuestions.id,
      verified: bankQuestions.verified,
      prompt: bankQuestions.prompt,
    })
    .from(bankQuestions)
    .where(eq(bankQuestions.roomId, room.id))
  let subs: HostState['host']['submissions'] = []
  if (round) {
    const rows = await db
      .select({
        id: submissions.id,
        playerId: submissions.playerId,
        playerName: players.name,
        playerProfile: players.profileKey,
        text: submissions.text,
        isCorrect: submissions.isCorrect,
        autoMatch: submissions.autoMatch,
      })
      .from(submissions)
      .innerJoin(players, eq(players.id, submissions.playerId))
      .where(eq(submissions.roundId, round.id))
      .orderBy(asc(submissions.createdAt))
    subs = rows.map((r) => ({
      ...r,
      playerProfile: (r.playerProfile as ProfileKey | null) ?? null,
    }))
  }
  // Host-only answer key for the locked ballot. The host UI keeps it hidden unless asked.
  let ballotKey: HostState['host']['ballotKey'] = null
  if (round && ballotVisible(round.phase as Phase)) {
    const nameOf = new Map(base.players.map((p) => [p.id, p.name]))
    const profileOf = new Map(base.players.map((p) => [p.id, p.profile]))
    const opts = await db
      .select()
      .from(ballotOptions)
      .where(eq(ballotOptions.roundId, round.id))
      .orderBy(asc(ballotOptions.position))
    ballotKey = opts.map((o) => ({
      id: o.id,
      isTruth: o.isTruth,
      authors: o.authorIds.map((id) => nameOf.get(id) ?? 'Former player'),
      authorTags: o.authorIds.map((id) => ({
        id,
        name: nameOf.get(id) ?? 'Former player',
        profile: profileOf.get(id) ?? null,
      })),
    }))
  }
  let verified = false
  if (round?.questionId) {
    const [qrow] = await db
      .select({ verified: bankQuestions.verified })
      .from(bankQuestions)
      .where(eq(bankQuestions.id, round.questionId))
    verified = !!qrow?.verified
  }
  return {
    ...base,
    host: {
      answer: round?.answer ?? null,
      sourceNote: round?.sourceNote ?? null,
      verified,
      submissions: subs,
      ballotKey,
      plan: room.plan,
      nextPrompt:
        bank.find(
          (b) =>
            b.id ===
            (room.plan.mode === 'selected' ? room.plan.queue[room.currentRound] : room.plan.next),
        )?.prompt ?? null,
      bankCount: bank.length,
      unverifiedCount: bank.filter((b) => !b.verified).length,
    },
  }
}

// ---------- game records (host only) ----------

/** Everything played so far in the room's current game, or null before the first round. */
async function readGameRecord(q: Q, room: Room): Promise<GameRecord | null> {
  const roundRows = await q.select().from(rounds).where(eq(rounds.roomId, room.id))
  if (!roundRows.length) return null
  const ids = roundRows.map((r) => r.id)
  // One query at a time: inside a transaction they all share a single connection.
  const playerRows = await q
    .select()
    .from(players)
    .where(eq(players.roomId, room.id))
    .orderBy(asc(players.joinedAt))
  const subRows = await q.select().from(submissions).where(inArray(submissions.roundId, ids))
  const optionRows = await q
    .select()
    .from(ballotOptions)
    .where(inArray(ballotOptions.roundId, ids))
    .orderBy(asc(ballotOptions.position))
  const voteRows = await q
    .select()
    .from(votes)
    .where(inArray(votes.roundId, ids))
    .orderBy(asc(votes.createdAt))
  const scoreRows = await q.select().from(scoreEvents).where(eq(scoreEvents.roomId, room.id))
  return buildGameRecord(
    {
      players: playerRows,
      rounds: roundRows,
      submissions: subRows,
      options: optionRows,
      votes: voteRows,
      scores: scoreRows,
    },
    (prompt) => POSTERS.find((movie) => movie.prompt === prompt)?.original,
  )
}

/**
 * Public recap for the game over screens. Everything in it was already shown at a reveal, so a
 * round that never got that far stays out, and nothing is returned while the game is running.
 */
export async function getRecap(code: string): Promise<GameRecord> {
  const room = await findRoom(db, code)
  if (room.status !== 'finished') throw new HttpError(409, 'The game isn’t over yet.')
  const record = await readGameRecord(db, room)
  return {
    players: record?.players ?? [],
    rounds: record?.rounds.filter((r) => r.revealed) ?? [],
  }
}

/** This game and the saved ones. A round still being played stays out until it is revealed. */
export async function listGameRecords(code: string, token: string | null): Promise<GameRecords> {
  const room = await findRoom(db, code)
  requireHost(room, token)
  const current = await readGameRecord(db, room)
  if (current && room.status !== 'finished') {
    current.rounds = current.rounds.filter((r) => r.revealed)
  }
  const saved = await db
    .select({ id: savedGames.id, savedAt: savedGames.savedAt, record: savedGames.record })
    .from(savedGames)
    .where(eq(savedGames.roomId, room.id))
    .orderBy(desc(savedGames.savedAt))
  return {
    current: current?.rounds.length ? current : null,
    saved: saved.map((g) => ({ ...g, savedAt: g.savedAt.toISOString() })),
  }
}

// ---------- bank (host only) ----------

export async function listBank(code: string, token: string | null): Promise<BankQuestion[]> {
  const room = await findRoom(db, code)
  requireHost(room, token)
  const used = await db
    .select({ qid: rounds.questionId })
    .from(rounds)
    .where(eq(rounds.roomId, room.id))
  const usedIds = new Set(used.map((u) => u.qid))
  const rows = await db
    .select()
    .from(bankQuestions)
    .where(eq(bankQuestions.roomId, room.id))
    .orderBy(asc(bankQuestions.sortOrder), asc(bankQuestions.createdAt))
  return rows.map((r) => ({
    id: r.id,
    category: r.category as Category,
    prompt: r.prompt,
    answer: r.answer,
    sourceNote: r.sourceNote,
    verified: r.verified,
    sortOrder: r.sortOrder,
    used: usedIds.has(r.id),
  }))
}

export async function createBankItem(code: string, token: string | null, body: unknown) {
  const item = parse(bankItemSchema, body)
  return tx(async (q) => {
    const room = await findRoom(q, code, true)
    requireHost(room, token)
    const [{ n, maxOrder }] = await q
      .select({
        n: sql<number>`count(*)::int`,
        maxOrder: sql<number>`coalesce(max(${bankQuestions.sortOrder}), 0)::int`,
      })
      .from(bankQuestions)
      .where(eq(bankQuestions.roomId, room.id))
    if (n >= 200) throw new HttpError(409, 'The bank is full (200 questions max).')
    const [row] = await q
      .insert(bankQuestions)
      .values({ ...item, roomId: room.id, sortOrder: maxOrder + 1 })
      .returning({ id: bankQuestions.id })
    return row
  })
}

export async function updateBankItem(
  code: string,
  token: string | null,
  id: string,
  body: unknown,
) {
  const item = parse(bankItemSchema, body)
  const qid = parse(z.uuid(), id)
  const room = await findRoom(db, code)
  requireHost(room, token)
  const updated = await db
    .update(bankQuestions)
    .set(item)
    .where(and(eq(bankQuestions.id, qid), eq(bankQuestions.roomId, room.id)))
    .returning({ id: bankQuestions.id })
  if (!updated.length) throw new HttpError(404, 'Question not found.')
  return { ok: true }
}

export async function deleteBankItem(code: string, token: string | null, id: string) {
  const qid = parse(z.uuid(), id)
  return tx(async (q) => {
    const room = await findRoom(q, code, true)
    requireHost(room, token)
    const plan = room.plan
    if (plan.queue.includes(qid) || plan.next === qid)
      throw new HttpError(409, 'Remove this question from the lineup first.')
    await q
      .delete(bankQuestions)
      .where(and(eq(bankQuestions.id, qid), eq(bankQuestions.roomId, room.id)))
    if (plan.favorites.includes(qid))
      await touchRoom(q, room, {
        plan: {
          ...plan,
          favorites: plan.favorites.filter((id) => id !== qid),
          revision: plan.revision + 1,
        },
      })
    return { ok: true }
  })
}

export const bankImportSchema = z.object({
  questions: z.array(bankItemSchema).min(1).max(200),
})

/**
 * Bring questions from a file exported from another room. A question with the same category and
 * prompt as one already here is updated (answer, source note, verified); anything else is added.
 * Nothing is deleted, so a question removed in the old room stays in this one.
 */
export async function importBank(code: string, token: string | null, body: unknown) {
  const { questions } = parse(bankImportSchema, body)
  return tx(async (q) => {
    const room = await findRoom(q, code, true)
    requireHost(room, token)
    const rows = await q
      .select({
        id: bankQuestions.id,
        category: bankQuestions.category,
        prompt: bankQuestions.prompt,
        sortOrder: bankQuestions.sortOrder,
      })
      .from(bankQuestions)
      .where(eq(bankQuestions.roomId, room.id))
    const keyOf = (category: string, prompt: string) => category + '|' + normalizeAnswer(prompt)
    const existing = new Map(rows.map((r) => [keyOf(r.category, r.prompt), r.id]))
    let count = rows.length
    let maxOrder = rows.reduce((m, r) => Math.max(m, r.sortOrder), 0)
    let added = 0
    let updated = 0
    let skipped = 0
    const seen = new Set<string>()
    for (const item of questions) {
      const key = keyOf(item.category, item.prompt)
      if (seen.has(key)) {
        skipped++
        continue
      }
      seen.add(key)
      const id = existing.get(key)
      if (id) {
        await q
          .update(bankQuestions)
          .set({ answer: item.answer, sourceNote: item.sourceNote, verified: item.verified })
          .where(and(eq(bankQuestions.id, id), eq(bankQuestions.roomId, room.id)))
        updated++
      } else if (count >= 200) {
        skipped++
      } else {
        maxOrder++
        await q.insert(bankQuestions).values({ ...item, roomId: room.id, sortOrder: maxOrder })
        count++
        added++
      }
    }
    return { added, updated, skipped }
  })
}

export async function verifyAll(code: string, token: string | null, ids: string[]) {
  const room = await findRoom(db, code)
  requireHost(room, token)
  const valid = parse(z.array(z.uuid()).max(200), ids)
  if (!valid.length) return { ok: true }
  await db
    .update(bankQuestions)
    .set({ verified: true })
    .where(and(eq(bankQuestions.roomId, room.id), inArray(bankQuestions.id, valid)))
  return { ok: true }
}
