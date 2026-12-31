import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Avatar, PlayerChip, PlayerColorsProvider } from './Avatar'
import { Leaderboard } from './Leaderboard'

const draw = (name: string) =>
  render(<Avatar name={name} />).container.firstElementChild as HTMLElement

it('shows the first letter of the name', () => {
  expect(draw(' aunt sue').textContent).toBe('A')
  expect(draw('😀 Joy').textContent).toBe('😀')
  expect(draw('').textContent).toBe('?')
})

it('gives each player one color on every card, and former players none', () => {
  const player = { score: 0, isBot: false, online: true }
  const players = [
    { ...player, id: 'a', name: 'Ann', color: 0 },
    { ...player, id: 'b', name: 'Bob', color: 1 },
  ]
  render(
    <PlayerColorsProvider players={players}>
      <Leaderboard players={players} />
      <PlayerChip name="Bob">chip</PlayerChip>
      <PlayerChip name="Former player" />
    </PlayerColorsProvider>,
  )
  const [ann, bob] = screen.getAllByRole('listitem').map((li) => li.style.background)
  expect(ann).not.toBe(bob)
  expect(screen.getByText('chip').style.background).toBe(bob)
  const former = screen.getByText('Former player').parentElement!.style.background
  expect([ann, bob]).not.toContain(former)
})
