import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BOTTOM_GAP, FitToScreen } from './FitToScreen'

const card = () => screen.getByText('Ballot').parentElement as HTMLElement
const zoom = () => Number(card().style.zoom)
/** Pretend the column is `full` px tall at normal size and shrinks with its zoom. */
const columnHeight = (full: number) =>
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(() => full * zoom())
const screenWidth = (wide: boolean) =>
  vi.stubGlobal('matchMedia', () => ({ matches: wide }) as MediaQueryList)
const show = () =>
  render(
    <FitToScreen as="main">
      <p>Ballot</p>
    </FitToScreen>,
  )

describe('FitToScreen', () => {
  beforeEach(() => screenWidth(true))
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('keeps a column that fits at full size', () => {
    columnHeight(window.innerHeight - BOTTOM_GAP)
    show()
    expect(zoom()).toBe(1)
  })

  it('shrinks a column that is too tall, but no more than needed', () => {
    const space = window.innerHeight - BOTTOM_GAP
    columnHeight(space * 1.5)
    show()
    expect(space * 1.5 * zoom()).toBeLessThanOrEqual(space)
    expect(zoom()).toBeGreaterThan(0.62)
  })

  it('goes back to full size when the content gets shorter', () => {
    columnHeight(window.innerHeight * 2)
    const { rerender } = show()
    expect(zoom()).toBeLessThan(1)
    columnHeight(100)
    rerender(
      <FitToScreen as="main">
        <p>Ballot</p>
      </FitToScreen>,
    )
    expect(zoom()).toBe(1)
  })

  it('does nothing on a phone', () => {
    columnHeight(window.innerHeight * 2)

    screenWidth(false)
    show()
    expect(zoom()).toBe(1)
  })
})

describe('FitToScreen spare height', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('stretches short content to the bottom of the screen, so a cast can fill the gap', () => {
    screenWidth(true)
    columnHeight(100)
    show()
    expect(card().style.minHeight).toBe(`${window.innerHeight - BOTTOM_GAP}px`)
  })
})
