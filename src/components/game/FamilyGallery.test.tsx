import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { FAMILIES } from '@/lib/game-logic'
import { Avatar } from './Avatar'
import { AVATAR_THEMES } from './avatar-themes'
import { FamilyCast, ThemeGallery } from './FamilyGallery'

const shown = (el: Element) => (el as HTMLElement).style.backgroundImage

describe('themed avatars', () => {
  it('a pinned theme always shows that set', () => {
    const { container } = render(<Avatar profile="Trey" name="Trey" theme={9} />)
    const el = container.querySelector('[data-profile]')!
    expect(el.getAttribute('data-theme')).toBe('9')
    expect(shown(el)).toContain(AVATAR_THEMES[9].sheets.wilder)
  })

  it('a shifted avatar shows the original until its set has loaded', () => {
    // jsdom never loads images, so only the original sprite counts as loaded.
    const { container } = render(<Avatar profile="Ben" name="Ben" themeOffset={4} />)
    const el = container.querySelector('[data-profile]')!
    expect(el.getAttribute('data-theme')).toBe('0')
    expect(shown(el)).toContain(AVATAR_THEMES[0].sheets.wilder)
  })

  it('the gallery shows one person in every movie set, labeled', () => {
    const { container, getByText } = render(<ThemeGallery profile="Parker" />)
    const tiles = [...container.querySelectorAll('[data-profile]')]
    expect(tiles).toHaveLength(AVATAR_THEMES.length - 1)
    expect(tiles.every((t) => t.getAttribute('data-profile') === 'Parker')).toBe(true)
    expect(tiles.map((t) => t.getAttribute('data-theme'))).toEqual(
      AVATAR_THEMES.slice(1).map((_, i) => String(i + 1)),
    )
    for (const { name } of AVATAR_THEMES.slice(1)) expect(getByText(name)).toBeTruthy()
  })

  it('shows a Fletcher from their own family’s sheet, in every movie', () => {
    const { container } = render(<ThemeGallery profile="Heather" />)
    const tiles = [...container.querySelectorAll('[data-profile]')]
    expect(tiles.map(shown)).toEqual(
      AVATAR_THEMES.slice(1).map((t) => expect.stringContaining(t.sheets.fletcher)),
    )
  })

  it.each(FAMILIES)('the cast shows all of $title by name', ({ key, members }) => {
    const { container, getByText } = render(<FamilyCast family={key} />)
    const cast = [...container.querySelectorAll('[data-profile]')].map((t) =>
      t.getAttribute('data-profile'),
    )
    expect(cast).toEqual([...members])
    for (const p of members) expect(getByText(p)).toBeTruthy()
  })
})
