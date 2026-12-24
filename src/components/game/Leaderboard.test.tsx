import { act, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { PublicPlayer } from '@/lib/types'
import { Leaderboard } from './Leaderboard'

const team = (scores: Record<string, number>): PublicPlayer[] =>
  Object.entries(scores).map(([name, score]) => ({
    id: name,
    name,
    score,
    profile: null,
    isBot: false,
    online: true,
  }))
const rows = () =>
  within(screen.getByRole('list'))
    .getAllByRole('listitem')
    .map((li) => `${li.dataset.id} ${li.lastElementChild!.textContent}`)
const wait = (ms: number) => {
  // One timer starts the next, so step through them.
  for (let t = 0; t < ms; t += 50) act(() => vi.advanceTimersByTime(50))
}
beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

it('holds the old scores, counts the points up, then changes places', () => {
  const { rerender } = render(<Leaderboard animate players={team({ Ann: 5, Bob: 3 })} />)
  rerender(<Leaderboard animate players={team({ Ann: 5, Bob: 7 })} />)
  expect(rows()).toEqual(['Ann 5', 'Bob 3'])
  wait(1000)
  expect(rows()).toEqual(['Ann 5', 'Bob 3'])
  expect(screen.queryByText('+4')).toBeNull()
  wait(1100)
  expect(rows()).toEqual(['Ann 5', 'Bob 7'])
  expect(screen.getByText('+4')).toBeInTheDocument()
  wait(300)
  expect(rows()).toEqual(['Bob 7', 'Ann 5'])
  wait(2000)
  expect(screen.queryByText('+4')).toBeNull()
})
it('is not disturbed by the polls in between', () => {
  const { rerender } = render(<Leaderboard animate players={team({ Ann: 5, Bob: 3 })} />)
  rerender(<Leaderboard animate players={team({ Ann: 5, Bob: 7 })} />)
  wait(700)
  rerender(<Leaderboard animate players={team({ Bob: 7, Ann: 5 })} />)
  wait(700)
  expect(screen.getByText('+4')).toBeInTheDocument()
})
it('just updates when someone joins, when a new game resets the scores, and on phones', () => {
  const { rerender } = render(<Leaderboard animate players={team({ Ann: 5, Bob: 3 })} />)
  rerender(<Leaderboard animate players={team({ Ann: 5, Bob: 3, Cat: 0 })} />)
  expect(rows()).toEqual(['Ann 5', 'Bob 3', 'Cat 0'])
  rerender(<Leaderboard animate players={team({ Ann: 0, Bob: 0, Cat: 0 })} />)
  expect(rows()).toEqual(['Ann 0', 'Bob 0', 'Cat 0'])
  rerender(<Leaderboard players={team({ Ann: 0, Bob: 2, Cat: 0 })} />)
  expect(rows()).toEqual(['Bob 2', 'Ann 0', 'Cat 0'])
})
