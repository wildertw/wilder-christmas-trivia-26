/**
 * One color per player in a room. The server hands them out in this order (`players.color` is the
 * index), so the first players get the ones that are easiest to tell apart. Append only: saved
 * games refer to colors by index. Needs at least MAX_PLAYERS entries.
 */
export const PLAYER_COLORS = [
  '#e02b3c', // red
  '#2b7de9', // blue
  '#ffd92e', // yellow
  '#23a94d', // green
  '#9a45e0', // purple
  '#ff8b1f', // orange
  '#22d3d6', // cyan
  '#ff86cc', // pink
  '#b4ea3a', // lime
  '#8a5630', // brown
  '#f6f1e4', // cream
  '#0f7a78', // teal
  '#c5b0ff', // lavender
  '#8a1538', // maroon
  '#6f7d18', // olive
  '#ffbd96', // peach
  '#3b3fc4', // indigo
  '#94a1b3', // gray
  '#8df0ba', // mint
  '#c41a94', // magenta
  '#14592f', // forest
  '#8fcbff', // sky
  '#c1962b', // bronze
  '#50505c', // charcoal
] as const

const DARK = '#0b1026'
const LIGHT = '#ffffff'

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Whichever of white and navy is easier to read on this color. */
export const textOn = (color: string) =>
  contrast(color, LIGHT) >= contrast(color, DARK) ? LIGHT : DARK

/** The first color nobody in the room has, or null when they are all taken. */
export function nextColor(taken: Iterable<number | null>): number | null {
  const used = new Set(taken)
  const free = PLAYER_COLORS.findIndex((_, i) => !used.has(i))
  return free < 0 ? null : free
}
