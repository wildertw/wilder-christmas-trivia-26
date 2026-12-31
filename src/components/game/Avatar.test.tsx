import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Avatar } from './Avatar'

const draw = (name: string) =>
  render(<Avatar name={name} />).container.firstElementChild as HTMLElement

it('shows the first letter of the name', () => {
  expect(draw(' aunt sue').textContent).toBe('A')
  expect(draw('😀 Joy').textContent).toBe('😀')
  expect(draw('').textContent).toBe('?')
})

it('gives a name one color, however it is typed, and different names different ones', () => {
  expect(draw('Sam').getAttribute('style')).toBe(draw('sam ').getAttribute('style'))
  const colors = ['Ann', 'Bob', 'Cat', 'Dan', 'Eve'].map((n) => draw(n).getAttribute('style'))
  expect(new Set(colors).size).toBeGreaterThan(2)
})
