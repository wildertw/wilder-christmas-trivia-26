import { render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildRevealShow, revealPositionAt, REVEAL_TIMING } from '@/lib/reveal-show'
import type { PublicRound } from '@/lib/types'
import { RevealShow } from './RevealShow'

const tag = (id: string, name: string) => ({ id, name, profile: null })

const round = {
  multiplier: 1,
  reveal: {
    startedAt: new Date().toISOString(),
    answer: 'A real sleigh bell maker',
    sourceNote: '',
    correctPlayers: ['Trey'],
    correctTags: [tag('t', 'Trey')],
    awards: [],
    options: [
      {
        id: 'x1',
        text: 'A reindeer dentist',
        isTruth: false,
        authors: ['Dad'],
        voters: ['Mom', 'Sue'],
        authorTags: [tag('d', 'Dad')],
        voterTags: [tag('m', 'Mom'), tag('s', 'Sue')],
      },
      {
        id: 'x2',
        text: 'A real sleigh bell maker',
        isTruth: true,
        authors: [],
        voters: ['Ashley'],
        authorTags: [],
        voterTags: [tag('a', 'Ashley')],
      },
      {
        id: 'x3',
        text: 'A tinsel inspector',
        isTruth: false,
        authors: ['Mom'],
        voters: [],
        authorTags: [tag('m', 'Mom')],
        voterTags: [],
      },
    ],
  },
} as unknown as PublicRound

const steps = buildRevealShow(
  round.reveal!.options.map((o) => ({
    id: o.id,
    isTruth: o.isTruth,
    voterCount: o.voterTags.length,
  })),
)
const at = (ms: number) => ({ steps, ...revealPositionAt(steps, ms) })
const { introMs, unpickedMs, bluffMs } = REVEAL_TIMING

describe('RevealShow on the TV', () => {
  it('opens without giving anything away', () => {
    render(<RevealShow round={round} show={at(0)} />)
    expect(screen.getByText('Who got fooled?')).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/sleigh bell maker|reindeer|Dad/)
  })

  it('lists bluffs nobody picked together, with who wrote them', () => {
    render(<RevealShow round={round} show={at(introMs)} />)
    expect(screen.getByText('Nobody fell for this one')).toBeInTheDocument()
    expect(screen.getByText('A tinsel inspector')).toBeInTheDocument()
    expect(document.body.textContent).toContain('Bluff by Mom')
    expect(document.body.textContent).not.toMatch(/sleigh bell maker/)
  })

  it('shows one bluff with who fell for it and who wrote it, keeping its ballot letter', () => {
    render(<RevealShow round={round} show={at(introMs + unpickedMs)} />)
    expect(screen.getByText('A reindeer dentist')).toBeInTheDocument()
    expect(screen.getByText('Fooled 2')).toBeInTheDocument()
    const fooled = screen.getByRole('list', { name: 'Fell for it' })
    expect(
      within(fooled)
        .getAllByRole('listitem')
        .map((li) => li.textContent?.slice(-3)),
    ).toEqual(['Mom', 'Sue'])
    expect(within(screen.getByRole('list', { name: 'Written by' })).getByText('Dad')).toBeTruthy()
    // Keeps its ballot letter (A) so the room can match it to what they voted for.
    expect(screen.getByText('A reindeer dentist').textContent).toBe('AA reindeer dentist')
    expect(document.body.textContent).not.toMatch(/sleigh bell maker/)
  })

  it('saves the real answer for last, with who spotted it and who knew it', () => {
    render(<RevealShow round={round} show={at(introMs + unpickedMs + bluffMs)} />)
    expect(screen.getByText('The real answer')).toBeInTheDocument()
    expect(document.body.textContent).toContain('A real sleigh bell maker')
    expect(
      within(screen.getByRole('list', { name: 'Spotted the truth' })).getByText('Ashley'),
    ).toBeTruthy()
    expect(
      within(screen.getByRole('list', { name: 'Knew it outright' })).getByText('Trey'),
    ).toBeTruthy()
  })
})

describe('fitting the TV', () => {
  afterEach(() => vi.restoreAllMocks())
  const zoomOf = () =>
    Number((document.querySelector('.pop-in')!.parentElement as HTMLElement).style.zoom)
  /** Pretend the card is `full` px tall at normal size and shrinks with its zoom. */
  const cardHeight = (full: number) =>
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(() => full * zoomOf())

  it('leaves a card that fits at full size', () => {
    cardHeight(window.innerHeight / 2)
    render(<RevealShow round={round} show={at(introMs)} />)
    expect(zoomOf()).toBe(1)
  })

  it('shrinks a card that is too tall until it fits', () => {
    cardHeight(window.innerHeight * 1.5)
    render(<RevealShow round={round} show={at(introMs)} />)
    expect(zoomOf()).toBeLessThan(0.67)
    expect(zoomOf()).toBeGreaterThan(0.5)
  })
})
