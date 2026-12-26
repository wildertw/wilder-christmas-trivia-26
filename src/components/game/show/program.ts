import { type FamilyKey, type ProfileKey, rankPlayers } from '@/lib/game-logic'
import type { PublicPlayer, PublicRound } from '@/lib/types'
import type { Name } from './faces'
import type { Move } from './moves'
import { reactions } from './reactions'
export type Responses = Partial<Record<Name, Move | 'pack'>>

/** Each family's row on the stage, left to right. */
export const companies: Record<FamilyKey, Name[]> = {
  wilder: [
    'Ashley',
    'Trey',
    'Harriett',
    'Richard',
    'Parker',
    'AutumnDog',
    'Jamie',
    'Jimmy',
    'Ben',
    'Autumn',
  ],
  fletcher: ['Steve', 'Heather', 'Christian'],
}
const { wilder, fletcher } = companies
export const everyone: Name[] = [...wilder, ...fletcher]
export const companyOf = (who: Name): FamilyKey => (fletcher.includes(who) ? 'fletcher' : 'wilder')
/** How long a family has the stage before the other one takes over, in seconds. */
export const TURN: Record<FamilyKey, number> = { wilder: 70, fletcher: 45 }
/** The results stage: the whole of every family with someone playing (the Wilders if nobody is). */
export function resultsCast(players: readonly Pick<PublicPlayer, 'profile'>[]): Name[] {
  const playing = new Set(players.flatMap((p) => (p.profile ? [companyOf(p.profile)] : [])))
  return playing.has('fletcher') ? (playing.has('wilder') ? everyone : fletcher) : wilder
}
/** Who can play each gag: one list of players per version, the lead first. */
export const acts = {
  knock: [['Trey'], ['Christian']],
  peek: [['Ashley'], ['Heather']],
  glass: [['Parker']],
  glasses: [['Richard']],
  straighten: [['Harriett']],
  hang: [['Ben']],
  push: [['Jimmy']],
  drop: [['Jamie'], ['Steve']],
  dance: [['Ashley', 'Trey']],
  snow: [['Jamie', 'Jimmy']],
  snooze: [
    ['Harriett', 'Richard'],
    ['Heather', 'Steve'],
  ],
  crawl: [['Autumn', 'Parker']],
  gift: [
    ['Ben', 'AutumnDog'],
    ['Steve', 'Christian'],
  ],
  freeze: [wilder, fletcher],
  wall: [['Trey'], ['Christian']],
  shake: [['Parker']],
  lights: [['AutumnDog']],
} satisfies Record<string, Name[][]>
export type Special = keyof typeof acts
export type Story =
  Special | 'wave' | 'victory' | 'oops' | 'bluff' | 'waiting' | 'pack' | 'welcome' | 'cell'
const partners: Record<Name, Special> = {
  Ashley: 'dance',
  Trey: 'dance',
  Harriett: 'snooze',
  Richard: 'snooze',
  Parker: 'crawl',
  Autumn: 'crawl',
  Jamie: 'snow',
  Jimmy: 'snow',
  Ben: 'gift',
  AutumnDog: 'gift',
  Heather: 'snooze',
  Steve: 'snooze',
  Christian: 'gift',
}
export const duet = (who: Name) => partners[who]
/** Extra canvas above and below the cast's box, as a share of its height. */
export const HEADROOM = 0.5
export const FOOTROOM = 0.12
/** Size of the leading character in a close-up, as a share of the box height (Parker's hair adds a bit). */
export const closeUp = { knock: 1.3, glass: 1.2 } as const
export const duration = (story: Story) =>
  story === 'snow' ? 6.6 : story === 'pack' ? 5.8 : story === 'freeze' ? 4.3 : 4.9
export function roster(story: Story, who: Name): Name[] {
  if (!Object.hasOwn(acts, story)) return [who]
  const versions: Name[][] = acts[story as Special]
  return versions.find((players) => players.includes(who)) ?? versions[0]
}
/** Special scenes: these can take over the whole screen (see `spotlight` in PageCast). */
export const takesOver = (story: Story) =>
  story === 'cell' || (Object.hasOwn(acts, story) && !needsProp.includes(story))
/**
 * The row everyone stands in, in shares of the stage's width (`base` is a height in px). Narrow
 * stages put more than five people in two rows. A small family stands together in the middle.
 */
export function formation(count: number, width: number, height: number) {
  const narrow = width / height < 3.15 && height > 139
  const rows = narrow && count > 5 ? 2 : 1
  const cols = Math.ceil(count / rows)
  const base = Math.min(
    height * (rows > 1 ? 0.459 : 0.84),
    width * (narrow ? 1.815 / Math.max(5, cols) : 1.94 / Math.max(10, cols)),
  )
  // Where the first and last in a single row stand: far enough in to raise their arms.
  const side = Math.max(0.05, (0.36 * base) / width)
  const spread = (1 - 2 * side) / Math.max(1, count - 1)
  const step = rows > 1 ? 1 / cols : count < 8 ? Math.min(spread, (0.95 * base) / width) : spread
  const row = (i: number) => Math.floor(i / cols)
  const x = (i: number) => {
    const inRow = Math.min(cols, count - row(i) * cols)
    return 0.5 + ((i % cols) - (inRow - 1) / 2) * step
  }
  return { base, side, rows, cols, step, row, x }
}
/** Where each of `count` people stands when the whole family fills the screen. */
export function crowd(i: number, count: number, wide: boolean) {
  const cols = Math.min(count, wide ? 5 : 3),
    rows = Math.ceil(count / cols),
    row = Math.floor(i / cols),
    inRow = Math.min(cols, count - row * cols)
  return { x: ((i % cols) + 0.5 + (cols - inRow) / 2) / cols, row, rows, cols }
}
export type Scene = { who: Name; story: Story }
/** Scenes built around a prop on the page (the Create button, the scoreboard). They play there. */
const needsProp: Story[] = ['push', 'hang']
const gags = (Object.keys(acts) as Special[]).filter((story) => !needsProp.includes(story))
/** Moves everyone can do. Each character's own specialty is `cell`. */
export const anyone: Story[] = ['wave', 'victory', 'bluff', 'oops', 'waiting', 'pack']

/** Everything one character can do. `cast` is who is on hand to play the other parts. */
export function scenesFor(who: Name, cast: readonly Name[], reactions = true): Scene[] {
  const mine = gags.filter((g) => {
    const players = roster(g, who)
    return players.includes(who) && players.every((name) => cast.includes(name))
  })
  return [...mine, 'cell' as const, ...(reactions ? anyone : [])].map((story) => ({ who, story }))
}
/** One pass of a family's show: every gag it can play, every specialty, each shared move once. */
export function companyScenes(cast: readonly Name[], random: () => number = Math.random): Scene[] {
  const leads = shuffle(cast, random)
  return [
    ...gags.flatMap((story) =>
      (acts[story] as Name[][])
        .filter((players) => players.every((name) => cast.includes(name)))
        .map(([who]): Scene => ({ who, story })),
    ),
    ...cast.map((who): Scene => ({ who, story: 'cell' })),
    ...anyone.map((story, i): Scene => ({ who: leads[i % leads.length], story })),
  ]
}
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const list = [...items]
  for (let i = list.length - 1; i > 0; i--) {
    const k = Math.floor(random() * (i + 1))
    ;[list[i], list[k]] = [list[k], list[i]]
  }
  return list
}
/**
 * Deal scenes in random order. Nothing repeats until the whole list has played, and a new pass
 * never opens with the scene that just finished.
 */
export function playlist(scenes: () => Scene[], random: () => number = Math.random) {
  let deck: Scene[] = []
  let last: Scene | undefined
  return (): Scene => {
    if (!deck.length) {
      deck = shuffle(scenes(), random)
      const top = deck[deck.length - 1]
      if (deck.length > 1 && last && top.story === last.story && top.who === last.who)
        deck.unshift(deck.pop()!)
    }
    last = deck.pop()!
    return last
  }
}
export function resultMove(
  round: Pick<PublicRound, 'phase' | 'reveal'>,
  profile?: ProfileKey | null,
): Story {
  if (!profile || !round.reveal || round.phase !== 'reveal') return 'wave'
  const move = reactions(round)[profile]
  return move === 'victory' || move === 'oops' || move === 'bluff' ? move : 'wave'
}
export function finishMove(players: PublicPlayer[], playerId: string): Story {
  const ranked = rankPlayers(players),
    mine = ranked.find((p) => p.id === playerId)
  if (!mine) return 'wave'
  if (mine.place === 1) return 'victory'
  return mine.place === ranked[ranked.length - 1].place ? 'pack' : 'wave'
}
