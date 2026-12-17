import { useSyncExternalStore } from 'react'

/**
 * Portrait sets for the family profiles. Every file is a 3×3 sprite in `PROFILES` order (row-major),
 * like the original `/wilder-avatars.avif`. The original comes first: it is what the server renders,
 * and what people who prefer reduced motion keep seeing.
 */
export const AVATAR_THEMES = [
  '/wilder-avatars.avif',
  '/avatars/charlie-brown.webp',
  '/avatars/christmas-carol.webp',
  '/avatars/christmas-carol-2009.webp',
  '/avatars/frosty.webp',
  '/avatars/garfield-christmas.webp',
  '/avatars/grinch.webp',
  '/avatars/nightmare-before-christmas.webp',
  '/avatars/polar-express.webp',
  '/avatars/simpsons.webp',
  '/avatars/whoville.webp',
] as const

/** Display names for AVATAR_THEMES, index for index. */
export const AVATAR_THEME_NAMES = [
  'The Wilders',
  'Charlie Brown Christmas',
  'A Christmas Carol',
  'A Christmas Carol (2009)',
  'Frosty the Snowman',
  'Garfield Christmas',
  'The Grinch',
  'Nightmare Before Christmas',
  'The Polar Express',
  'The Simpsons',
  'Whoville',
] as const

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
  const img = new Image()
  img.onload = () => {
    loading.delete(index)
    loaded.add(index)
    emit({ ...state, loaded: new Set(loaded) })
    onReady?.()
  }
  img.onerror = () => loading.delete(index) // skip this set; try again next time it comes round
  img.src = AVATAR_THEMES[index]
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
    // All ten sets are ~700 KB together. Fetch them once so galleries and shifted avatars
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
