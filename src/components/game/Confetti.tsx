import { useEffect, useState } from 'react'

const COLORS = ['var(--gold)', 'var(--secondary)', 'var(--accent)', 'oklch(0.97 0.02 85)']
/** Steady "random" numbers, so every render draws the same pieces. */
const pick = (i: number, salt: number) => (Math.sin(i * 127.1 + salt * 311.7) * 43758.5453) % 1
const share = (i: number, salt: number) => Math.abs(pick(i, salt))

/** One burst of confetti over the whole screen, `at` ms from now. It clears itself away. */
export function Confetti({ at, pieces = 70 }: { at: number; pieces?: number }) {
  const [over, setOver] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setOver(true), at + 5500)
    return () => clearTimeout(id)
  }, [at])
  if (over) return null
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: pieces }, (_, i) => (
        <i
          key={i}
          style={
            {
              left: `${share(i, 1) * 100}%`,
              background: COLORS[i % COLORS.length],
              '--at': `${Math.round(at + share(i, 2) * 900)}ms`,
              '--fall': `${Math.round(2600 + share(i, 3) * 1400)}ms`,
              '--drift': `${Math.round(pick(i, 4) * 160)}px`,
              '--spin': `${Math.round(360 + share(i, 5) * 900)}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  )
}
