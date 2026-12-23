import { PROFILES, type ProfileKey, rankPlayers } from '@/lib/game-logic'
import type { PublicPlayer, PublicRound } from '@/lib/types'
import type { Name } from './faces'
import type { Move } from './moves'
import { reactions } from './reactions'
export type Responses = Partial<Record<Name, Move | 'pack'>>

export const family: Name[] = [...PROFILES, 'AutumnDog']
export const stageOrder: Name[] = [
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
]
export const acts = {
  knock: ['Trey'],
  peek: ['Ashley'],
  glass: ['Parker'],
  glasses: ['Richard'],
  straighten: ['Harriett'],
  hang: ['Ben'],
  push: ['Jimmy'],
  drop: ['Jamie'],
  dance: ['Ashley', 'Trey'],
  snow: ['Jamie', 'Jimmy'],
  snooze: ['Harriett', 'Richard'],
  crawl: ['Autumn', 'Parker'],
  gift: ['Ben', 'AutumnDog'],
  freeze: stageOrder,
  wall: ['Trey'],
  shake: ['Parker'],
  lights: ['AutumnDog'],
} satisfies Record<string, Name[]>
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
}
export const duet = (who: Name) => partners[who]
/** Extra canvas above and below the cast's box, as a share of its height. */
export const HEADROOM = 0.5
export const FOOTROOM = 0.12
/** Size of the leading character in a close-up, as a share of the box height (Parker's hair adds a bit). */
export const closeUp = { knock: 1.3, glass: 1.2 } as const
export const duration = (story: Story) =>
  story === 'snow' ? 5.7 : story === 'pack' ? 5.8 : story === 'freeze' ? 3.15 : 4.9
export function roster(story: Story, who: Name): Name[] {
  return Object.hasOwn(acts, story) ? acts[story as Special] : [who]
}
/** Special scenes: these can take over the whole screen (see `spotlight` in PageCast). */
export const takesOver = (story: Story) =>
  story === 'cell' || (Object.hasOwn(acts, story) && !needsProp.includes(story))
/** Where each of `count` people stands when the whole family fills the screen. */
export function crowd(i: number, count: number, wide: boolean) {
  const cols = wide ? 5 : 3,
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
    const players: Name[] = acts[g]
    return players.includes(who) && players.every((name) => cast.includes(name))
  })
  return [...mine, 'cell' as const, ...(reactions ? anyone : [])].map((story) => ({ who, story }))
}
/** One pass of the full family's show: every gag, every specialty, and each shared move once. */
export function companyScenes(random: () => number = Math.random): Scene[] {
  const leads = shuffle(family, random)
  return [
    ...gags.map((story): Scene => ({ who: acts[story][0], story })),
    ...family.map((who): Scene => ({ who, story: 'cell' })),
    ...anyone.map((story, i): Scene => ({ who: leads[i], story })),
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
