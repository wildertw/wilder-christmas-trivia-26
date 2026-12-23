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
export const first: Record<Name, Special> = {
  Ashley: 'peek',
  Trey: 'knock',
  Harriett: 'straighten',
  Richard: 'glasses',
  Parker: 'glass',
  Autumn: 'crawl',
  Jamie: 'drop',
  Jimmy: 'snow',
  Ben: 'gift',
  AutumnDog: 'gift',
}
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
export const surprises: Special[] = ['freeze', 'wall', 'shake', 'lights']
export const house: Special[] = [
  'straighten',
  'dance',
  'knock',
  'snow',
  'glasses',
  'crawl',
  'snooze',
  'gift',
  'glass',
  'peek',
  'drop',
]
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
