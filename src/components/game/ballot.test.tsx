import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { PublicRound } from '@/lib/types'
import { BallotBoard } from './BallotBoard'
import { RevealBoard } from './RevealBoard'

const ballot = [
  { id: 'x1', text: 'A reindeer dentist' },
  { id: 'x2', text: 'The real thing' },
  { id: 'x3', text: 'A sleigh bell polisher' },
]

describe('BallotBoard', () => {
  it('letters options in the stored order with no truth or author markers', () => {
    render(<BallotBoard ballot={ballot} />)
    const items = within(screen.getByRole('list', { name: 'Ballot' })).getAllByRole('listitem')
    expect(items.map((li) => li.textContent)).toEqual([
      'AA reindeer dentist',
      'BThe real thing',
      'CA sleigh bell polisher',
    ])
    expect(document.body.textContent).not.toMatch(/truth|bluff by/i)
  })
})

describe('BallotBoard on the TV', () => {
  it('keeps every letter for a big party', () => {
    const many = Array.from({ length: 10 }, (_, i) => ({ id: `o${i}`, text: `Answer ${i}` }))
    render(<BallotBoard ballot={many} large />)
    const items = within(screen.getByRole('list', { name: 'Ballot' })).getAllByRole('listitem')
    expect(items).toHaveLength(10)
    expect(items[9].textContent).toBe('JAnswer 9')
  })
})

describe('RevealBoard', () => {
  it('keeps ballot order and letters instead of moving the truth to the top', () => {
    const round = {
      multiplier: 1,
      reveal: {
        answer: 'The real thing',
        sourceNote: '',
        correctPlayers: [],
        correctTags: [],
        awards: [],
        options: [
          {
            id: 'x1',
            text: 'A reindeer dentist',
            isTruth: false,
            authors: ['Dad'],
            voters: [],
            authorTags: [{ id: 'd', name: 'Dad', profile: null }],
            voterTags: [],
          },
          {
            id: 'x2',
            text: 'The real thing',
            isTruth: true,
            authors: [],
            voters: ['Mom'],
            authorTags: [],
            voterTags: [{ id: 'm', name: 'Mom', profile: null }],
          },
          {
            id: 'x3',
            text: 'A sleigh bell polisher',
            isTruth: false,
            authors: ['Sue'],
            voters: [],
            authorTags: [{ id: 's', name: 'Sue', profile: null }],
            voterTags: [],
          },
        ],
      },
    } as unknown as PublicRound
    const { container } = render(<RevealBoard round={round} />)
    const rows = [...container.querySelectorAll('ul > li')].map(
      (li) => li.querySelector('p')?.textContent,
    )
    expect(rows).toEqual(['AA reindeer dentist', 'BThe real thing', 'CA sleigh bell polisher'])
  })
})
