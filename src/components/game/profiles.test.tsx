import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  FAMILIES,
  PROFILES,
  familyOf,
  isProfileKey,
  isReservedProfileName,
  profileTile,
} from '@/lib/game-logic'
import type { PublicRound } from '@/lib/types'
import { Avatar } from './Avatar'
import { Leaderboard } from './Leaderboard'
import { RevealBoard } from './RevealBoard'

describe('profiles', () => {
  it('lists each family in the order of its portrait sheet', () => {
    expect(FAMILIES[1].members).toEqual(['Heather', 'Christian', 'Steve'])
    expect(PROFILES).toEqual([...FAMILIES[0].members, ...FAMILIES[1].members])
    expect(new Set(PROFILES.map((p) => p.toLowerCase())).size).toBe(PROFILES.length)
    expect(FAMILIES[0].members).toEqual([
      'Ashley',
      'Trey',
      'Harriett',
      'Richard',
      'Jamie',
      'Jimmy',
      'Ben',
      'Autumn',
      'Parker',
    ])
  })

  it('maps each profile to its tile, row-major', () => {
    expect(FAMILIES[0].members.map((p) => profileTile(p).position)).toEqual([
      '0% 0%',
      '50% 0%',
      '100% 0%',
      '0% 50%',
      '50% 50%',
      '100% 50%',
      '0% 100%',
      '50% 100%',
      '100% 100%',
    ])
    expect(FAMILIES[1].members.map(profileTile)).toEqual([
      { size: '300% 100%', position: '0% 0%' },
      { size: '300% 100%', position: '50% 0%' },
      { size: '300% 100%', position: '100% 0%' },
    ])
    expect(familyOf('Steve').title).toBe('The Fletchers')
  })

  it('reserves profile names case-insensitively and validates keys', () => {
    expect(isReservedProfileName(' trey ')).toBe(true)
    expect(isReservedProfileName('Trey W')).toBe(false)
    expect(isReservedProfileName('STEVE')).toBe(true)
    expect(isProfileKey('Parker')).toBe(true)
    expect(isProfileKey('parker')).toBe(false)
  })
})

describe('Avatar', () => {
  it('renders a circular sprite tile at 300% for a profile', () => {
    const { container } = render(<Avatar profile="Jimmy" name="Jimmy" />)
    const el = container.firstElementChild as HTMLElement
    expect(el.className).toContain('rounded-full')
    expect(el.style.backgroundImage).toContain('/wilder-avatars.avif')
    expect(el.style.backgroundSize).toBe('300% 300%')
    expect(el.style.backgroundPosition).toBe('100% 50%')
  })

  it('falls back to an initial for guests', () => {
    const { container } = render(<Avatar profile={null} name="aunt sue" />)
    expect(container.textContent).toBe('A')
    expect((container.firstElementChild as HTMLElement).style.backgroundImage).toBe('')
  })
})

describe('profile display', () => {
  it('shows the matching portrait on the leaderboard', () => {
    const { container } = render(
      <Leaderboard
        players={[
          { id: '1', name: 'Harriett', profile: 'Harriett', score: 5, isBot: false, online: true },
          { id: '2', name: 'Guest Gus', profile: null, score: 2, isBot: false, online: true },
        ]}
      />,
    )
    const tiles = container.querySelectorAll('[data-profile]')
    expect([...tiles].map((t) => t.getAttribute('data-profile'))).toEqual(['Harriett'])
  })

  it('shows author and voter portraits on the reveal board', () => {
    const round = {
      multiplier: 1,
      reveal: {
        answer: 'Truth',
        sourceNote: '',
        correctPlayers: ['Parker'],
        correctTags: [{ id: 'p', name: 'Parker', profile: 'Parker' }],
        awards: [
          {
            playerId: 'b',
            name: 'Ben',
            profile: 'Ben',
            points: 1,
            reasons: [{ reason: 'fooled', points: 1 }],
          },
        ],
        options: [
          {
            id: 'o1',
            text: 'Bluff',
            isTruth: false,
            authors: ['Ben'],
            voters: ['Autumn'],
            authorTags: [{ id: 'b', name: 'Ben', profile: 'Ben' }],
            voterTags: [{ id: 'a', name: 'Autumn', profile: 'Autumn' }],
          },
        ],
      },
    } as unknown as PublicRound
    const { container } = render(<RevealBoard round={round} />)
    const shown = [...container.querySelectorAll('[data-profile]')].map((t) =>
      t.getAttribute('data-profile'),
    )
    expect(shown).toEqual(['Parker', 'Ben', 'Autumn', 'Ben'])
  })
})
