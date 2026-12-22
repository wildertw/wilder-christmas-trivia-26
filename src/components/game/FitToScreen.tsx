import { useLayoutEffect, useRef } from 'react'

const MIN_ZOOM = 0.4
const ZOOM_STEP = 0.02
/** Space kept free at the bottom of the TV: the page padding plus the row of bulbs. */
export const BOTTOM_GAP = 54
/** Below this width the TV page stacks into one scrolling column (Tailwind `lg`). */
const SIDE_BY_SIDE = '(min-width: 1024px)'

/** Shrink `card` just enough for `content` (its unzoomed wrapper) to be at most `space` px tall. */
export function zoomToFit(card: HTMLElement, content: HTMLElement, space: number) {
  // offsetHeight ignores the pop-in animation's transform.
  let zoom = 1
  card.style.zoom = '1'
  while (zoom > MIN_ZOOM && content.offsetHeight > space) {
    zoom = Math.max(MIN_ZOOM, zoom - ZOOM_STEP)
    card.style.zoom = String(zoom)
  }
}

/**
 * One column of the TV page. Nobody can scroll a TV, and a mini PC may use display scaling, so
 * a big party's ballot or leaderboard shrinks until it fits. Content that fits stays full size.
 */
export function FitToScreen({
  as: Tag,
  className,
  off,
  children,
}: {
  as: 'main' | 'aside'
  className?: string
  /** Leave the size alone (the staged reveal fits its own cards). */
  off?: boolean
  children: React.ReactNode
}) {
  const frame = useRef<HTMLElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)

  const fit = () => {
    if (!frame.current || !content.current || !card.current) return
    if (off || !window.matchMedia?.(SIDE_BY_SIDE).matches) {
      card.current.style.zoom = '1'
      return
    }
    const top = frame.current.getBoundingClientRect().top + window.scrollY
    zoomToFit(card.current, content.current, window.innerHeight - top - BOTTOM_GAP)
  }
  const latest = useRef(fit)

  // Every render can change the content, so fit before the browser paints it.
  useLayoutEffect(() => {
    latest.current = fit
    fit()
  })

  // Catches changes without a render: window size, fonts, and the poster image loading.
  useLayoutEffect(() => {
    let raf = 0
    const later = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => latest.current())
    }
    const watcher = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(later)
    if (content.current) watcher?.observe(content.current)
    window.addEventListener('resize', later)
    return () => {
      cancelAnimationFrame(raf)
      watcher?.disconnect()
      window.removeEventListener('resize', later)
    }
  }, [])

  return (
    <Tag ref={frame as React.RefObject<HTMLDivElement>} className={className}>
      <div ref={content}>
        <div ref={card}>{children}</div>
      </div>
    </Tag>
  )
}
