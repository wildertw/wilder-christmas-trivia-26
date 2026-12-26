import { useSyncExternalStore } from 'react'
import type { FamilyKey } from '@/lib/game-logic'

/**
 * Portrait sets for the family profiles, one sheet per family (see `FAMILIES` for the tile order). The
 * original comes first: it is what the server renders, and what people who prefer reduced motion keep
 * seeing.
 */
const themed = (file: string): Record<FamilyKey, string> => ({
  wilder: `/avatars/${file}.webp`,
  fletcher: `/avatars/fletcher/${file}.webp`,
})
export const AVATAR_THEMES: readonly { name: string; sheets: Record<FamilyKey, string> }[] = [
  {
    name: 'Original',
    sheets: { wilder: '/wilder-avatars.avif', fletcher: '/avatars/fletcher/original.webp' },
  },
  { name: 'Charlie Brown Christmas', sheets: themed('charlie-brown') },
  { name: 'A Christmas Carol', sheets: themed('christmas-carol') },
  { name: 'A Christmas Carol (2009)', sheets: themed('christmas-carol-2009') },
  { name: 'Frosty the Snowman', sheets: themed('frosty') },
  { name: 'Garfield Christmas', sheets: themed('garfield-christmas') },
  { name: 'The Grinch', sheets: themed('grinch') },
  { name: 'Nightmare Before Christmas', sheets: themed('nightmare-before-christmas') },
  { name: 'The Polar Express', sheets: themed('polar-express') },
  { name: 'The Simpsons', sheets: themed('simpsons') },
  { name: 'Whoville', sheets: themed('whoville') },
]

/** How long each portrait set stays up. */
export const AVATAR_ROTATE_MS = 6000

/**
 * Theme for a moment in time. It comes from the wall clock, not from when a page opened, so the host
 * console, the TV and every phone show the same set at the same time.
 */
export function themeIndexAt(nowMs: number): number {
  return Math.floor(nowMs / AVATAR_ROTATE_MS) % AVATAR_THEMES.length
}

export interface AvatarThemeState {
  /** Index into AVATAR_THEMES now on screen. */
  current: number
  /** The set being faded out, or null before the first change. */
  previous: number | null
  /** Sets whose image has loaded. The original (0) always counts as loaded. */
  loaded: ReadonlySet<number>
}

const INITIAL: AvatarThemeState = { current: 0, previous: null, loaded: new Set([0]) }
let state = INITIAL
const listeners = new Set<() => void>()
const loaded = new Set<number>([0])
const loading = new Set<number>()
let timer: ReturnType<typeof setInterval> | undefined

function emit(next: AvatarThemeState) {
  state = next
  for (const l of listeners) l()
}

function preload(index: number, onReady?: () => void) {
  if (loaded.has(index)) return onReady?.()
  if (loading.has(index)) return
  loading.add(index)
  // Every family changes together, so a set is ready once all of its sheets are.
  const sheets = Object.values(AVATAR_THEMES[index].sheets)
  let waiting = sheets.length
  for (const src of sheets) {
    const img = new Image()
    img.onload = () => {
      if (--waiting) return
      loading.delete(index)
      loaded.add(index)
      emit({ ...state, loaded: new Set(loaded) })
      onReady?.()
    }
    img.onerror = () => loading.delete(index) // skip this set; try again next time it comes round
    img.src = src
  }
}

/** Move to the clock's theme, but only once its image has loaded, so a circle never goes blank. */
function step() {
  const target = themeIndexAt(Date.now())
  if (target === state.current) return
  preload(target, () => {
    if (state.current === target || themeIndexAt(Date.now()) !== target) return
    emit({ ...state, current: target, previous: state.current })
  })
}

function reducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (listeners.size === 1) {
    // All ten sets are ~1 MB together. Fetch them once so galleries and shifted avatars
    // never wait, even for people who prefer reduced motion (who just don't rotate).
    AVATAR_THEMES.forEach((_, i) => preload(i))
    if (!timer && !reducedMotion()) {
      timer = setInterval(step, 1000)
      step()
    }
  }
  return () => {
    listeners.delete(listener)
    if (!listeners.size && timer) {
      clearInterval(timer)
      timer = undefined
    }
  }
}

/** The portrait set every family avatar on the page should show right now. */
export function useAvatarTheme(): AvatarThemeState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => INITIAL,
  )
}
