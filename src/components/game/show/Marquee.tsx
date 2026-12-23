// Hand-lettered arched title. The extrusions and ribbon share the game's oxblood and gold.
import { useId } from 'react'
const glyphs: Record<string, [number, string]> = {
  W: [130, 'M0 0H29L36 65 51 12H79L94 65 101 0H130L113 100H80L65 51 50 100H17Z'],
  I: [43, 'M0 0H43V18H36V82H43V100H0V82H7V18H0Z'],
  L: [68, 'M0 0H29V75H68V100H0Z'],
  D: [83, 'M0 0H49Q83 0 83 34V66Q83 100 49 100H0ZM29 24V76H43Q54 76 54 62V38Q54 24 43 24Z'],
  E: [73, 'M0 0H73V24H29V39H67V60H29V76H73V100H0Z'],
  R: [
    87,
    'M0 0H51Q83 0 83 28V38Q83 55 66 62L87 100H54L37 68H29V100H0ZM29 23V46H44Q54 46 54 36V33Q54 23 44 23Z',
  ],
  A: [93, 'M0 100L27 0H66L93 100H62L58 82H35L31 100ZM40 61H53L46 27Z'],
  S: [
    79,
    'M75 3V26Q53 22 37 22Q28 22 28 29Q28 35 42 37L54 40Q79 45 79 68Q79 102 40 102Q20 102 3 97V73Q23 79 39 79Q50 79 50 72Q50 66 36 64L25 61Q0 56 0 32Q0 -2 37 -2Q59 -2 75 3Z',
  ],
  H: [84, 'M0 0H29V37H55V0H84V100H55V62H29V100H0Z'],
}
const word = 'WILDERDASH'.split('')
const sizes = word.map((c) => glyphs[c][0] + 10)
const total = sizes.reduce((a, b) => a + b) - 10
const star = 'M0 -18 L4.5 -5.7 18 -5 7.2 3 11 16 0 8 -11 16 -7.2 3 -18 -5 -4.5 -5.7Z'
export function Marquee() {
  const id = 'wd' + useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <svg
      viewBox="0 0 1000 284"
      role="img"
      aria-label="The Wilder Family Presents Wilderdash 2026"
      className="wd-marquee"
    >
      <defs>
        <linearGradient id={id + 'foil'} x2="0" y2="1">
          <stop stopColor="#ffffcf" />
          <stop offset=".32" stopColor="#ffe98a" />
          <stop offset=".58" stopColor="#ffc549" />
          <stop offset="1" stopColor="#fb9324" />
        </linearGradient>
        <linearGradient id={id + 'velvet'} x2="0" y2="1">
          <stop stopColor="#fa4040" />
          <stop offset=".48" stopColor="#cb1020" />
          <stop offset="1" stopColor="#951020" />
        </linearGradient>
        <g id={id + 'letters'} fillRule="evenodd" strokeLinejoin="round">
          {word.map((c, i) => {
            const x = 500 - total / 2 + sizes.slice(0, i).reduce((a, b) => a + b, 0)
            const curve = (x + glyphs[c][0] * 0.5 - 500) / 460
            return (
              <path
                key={i}
                d={glyphs[c][1]}
                transform={`translate(${x} ${61 + curve * curve * 40}) skewY(${curve * 10})`}
              />
            )
          })}
        </g>
      </defs>
      <g textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="900">
        <text x="504" y="29" fontSize="21" letterSpacing="6" fill="#ffffea">
          THE WILDER FAMILY PRESENTS
        </text>
        <g fill="#ffd368">
          <path d="M142 21L213 19V23Z M858 21L787 19V23Z" />
          {[229, 771].map((x) => (
            <path d={star} key={x} transform={`translate(${x} 21) scale(.51)`} />
          ))}
        </g>
        <g strokeLinejoin="round">
          <use
            href={'#' + id + 'letters'}
            stroke="#540b1b"
            fill="#540b1b"
            strokeWidth={23}
            y={14}
          />
          <use href={'#' + id + 'letters'} stroke="#b71a1d" fill="#b71a1d" strokeWidth={17} y={6} />
          <use href={'#' + id + 'letters'} stroke="#8b280a" fill="#8b280a" strokeWidth={5} y={7} />
          <use
            href={'#' + id + 'letters'}
            fill={'url(#' + id + 'foil)'}
            stroke="#fff1aa"
            strokeWidth={3.5}
          />
          <path
            d="M365 212L278 226L304 243L290 272L382 258M635 212L722 226L696 243L710 272L618 258"
            fill="#ae1021"
            stroke="#721526"
            strokeWidth="5"
          />
          <path d="M345 210L380 254 351 248M655 210L620 254 649 248" fill="#660819" />
          <path
            d="M349 198Q500 169 651 198L644 259Q500 232 356 259Z"
            stroke="#621420"
            strokeWidth="10"
            fill="#72141a"
            transform="translate(0 5)"
          />
          <path
            d="M349 198Q500 169 651 198L644 259Q500 232 356 259Z"
            stroke="#fbbf53"
            strokeWidth="4"
            fill={'url(#' + id + 'velvet)'}
          />
        </g>
        <text
          x="503"
          y="232"
          fill="#fff6d5"
          fontSize="54"
          letterSpacing="6"
          stroke="#fff6d5"
          strokeWidth="1.8"
        >
          2026
        </text>
        {[393, 607].map((x) => (
          <path d={star} key={x} fill="#ffdc74" transform={`translate(${x} 219) scale(.82)`} />
        ))}
      </g>
    </svg>
  )
}
