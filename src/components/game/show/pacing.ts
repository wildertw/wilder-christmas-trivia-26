/** Shortest time between drawn frames, in ms. Set just under a whole number of screen refreshes. */
const SMOOTH = 9.5
const CALM = 29
const SAMPLE = 120

/**
 * Decides which screen refreshes to draw. Scenes draw on every refresh of a 60 Hz TV (every other
 * one at 120 Hz) and the idle family at about 30 a second, always evenly spaced: a limit that falls
 * between two refreshes, like 51 a second, silently halves the rate. A device that can't keep up
 * settles at 30.
 */
export function createPacer() {
  let seen = 0,
    frames = 0,
    total = 0,
    struggling = false
  return (now: number, last: number, acting: boolean) => {
    const gap = now - seen
    seen = now
    // Long gaps are a hidden tab or a page load, not a slow device.
    if (acting && !struggling && gap < 100) {
      total += gap
      if (++frames === SAMPLE) {
        struggling = total / SAMPLE > 22
        frames = total = 0
      }
    }
    return !last || now - last >= (acting && !struggling ? SMOOTH : CALM)
  }
}
