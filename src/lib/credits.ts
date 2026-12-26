import { useEffect } from 'react'

const SPEED = 70 // pixels a second
const REST_MS = 12_000

/**
 * Rolls the page to the bottom like film credits, rests, goes back to the top and starts over, for
 * a TV nobody is holding a mouse for. The first tap, key or scroll hands the page over for good.
 * Reduced motion never rolls.
 */
export function useCredits(startAfterMs: number) {
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    let timer: ReturnType<typeof setTimeout>
    const wait = (ms: number, next: () => void) => {
      timer = setTimeout(next, ms)
    }
    const roll = () => {
      let last = performance.now()
      let y = window.scrollY
      const step = (now: number) => {
        // A hidden tab stops drawing; don't jump ahead when it comes back.
        y += (Math.min(now - last, 100) / 1000) * SPEED
        last = now
        window.scrollTo(0, y)
        const end = document.documentElement.scrollHeight - window.innerHeight
        if (y < end) frame = requestAnimationFrame(step)
        else wait(REST_MS, rewind)
      }
      frame = requestAnimationFrame(step)
    }
    const rewind = () => {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      wait(REST_MS, roll)
    }
    const events = ['wheel', 'pointerdown', 'touchstart', 'keydown'] as const
    const stop = () => {
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      events.forEach((e) => window.removeEventListener(e, stop))
    }
    events.forEach((e) => window.addEventListener(e, stop, { passive: true }))
    wait(startAfterMs, roll)
    return stop
  }, [startAfterMs])
}
