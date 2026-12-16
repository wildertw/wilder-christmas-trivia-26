import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AVATAR_ROTATE_MS, AVATAR_THEMES, themeIndexAt } from './avatar-themes'

describe('avatar themes', () => {
  it('starts with the original sprite and ships every theme file', () => {
    expect(AVATAR_THEMES[0]).toBe('/wilder-avatars.avif')
    expect(new Set(AVATAR_THEMES).size).toBe(AVATAR_THEMES.length)
    for (const sprite of AVATAR_THEMES) {
      expect(existsSync(join(process.cwd(), 'public', sprite)), sprite).toBe(true)
    }
  })

  it('cycles through every theme in order from the wall clock, then wraps', () => {
    const seen = AVATAR_THEMES.map((_, i) => themeIndexAt(i * AVATAR_ROTATE_MS))
    expect(seen).toEqual(AVATAR_THEMES.map((_, i) => i))
    expect(themeIndexAt(AVATAR_THEMES.length * AVATAR_ROTATE_MS)).toBe(0)
    // Any two screens reading the clock inside the same slot agree.
    expect(themeIndexAt(5 * AVATAR_ROTATE_MS + 1)).toBe(themeIndexAt(6 * AVATAR_ROTATE_MS - 1))
  })
})
