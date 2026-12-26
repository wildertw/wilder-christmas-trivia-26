import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Pause, Play } from 'lucide-react'
import type { FamilyKey } from '@/lib/game-logic'
import type { Name } from './faces'
import {
  companies,
  companyOf,
  everyone,
  TURN,
  duet,
  duration,
  roster,
  companyScenes,
  playlist,
  scenesFor,
  takesOver,
  type Responses,
  type Scene,
  type Story,
} from './program'
import type { Shot } from './choreography'
import { finaleBusy } from './finale'
import { createPacer } from './pacing'
import { Marquee } from './Marquee'
import './pages.css'

type Size = 'company' | 'solo' | 'pair'
type Props = {
  who?: Name
  story?: Story
  size?: Size
  /** Who is in the company. By default the families take turns if it rotates, or it's the Wilders. */
  cast?: Name[]
  className?: string
  /** Keep performing: shuffle through every scene this cast can play. */
  rotate?: boolean
  /** Keep performing this one scene, with a pause in between. */
  loop?: boolean
  /**
   * Play special scenes at the size of the screen: `always` (the TV), `idle` (unless someone is
   * using the page) or `tap` (only when a character is tapped).
   */
  spotlight?: 'always' | 'idle' | 'tap'
  label?: string
  responses?: Responses
  /** The champion screen: idle for this many ms, then celebrate (see finale.ts) for good. */
  celebrateAfter?: number
  greeting?: string
}
const art = (id: Name) => '/show/' + id + '-full.webp'
type Commands = {
  /** End a big scene now, before the cast changes. */
  cut: () => void
  start: (who: Name, story: Story, tapped?: boolean) => void
  pause: (paused: boolean) => void
}
export function PageCast({
  who = 'Trey',
  story = 'welcome',
  size = 'solo',
  cast: troupe,
  className = '',
  rotate = false,
  loop = false,
  spotlight,
  label,
  greeting,
  responses,
  celebrateAfter,
}: Props) {
  const finale = celebrateAfter !== undefined
  const ref = useRef<HTMLDivElement>(null),
    controls = useRef<Commands | null>(null)
  const [paused, setPaused] = useState(false)
  const company = size === 'company'
  const takesTurns = company && rotate && !troupe
  const [family, setFamily] = useState<FamilyKey>('wilder')
  const primary = company
    ? (troupe ?? companies[family])
    : size === 'pair'
      ? roster(story, who)
      : [who]
  const ids = Array.from(
    new Set([...primary, ...(rotate && !company ? roster(duet(who), who) : [])]),
  )
  const responseKey = JSON.stringify(responses)
  const key = ids.join('|')
  const taps = useRef<Partial<Record<Name, () => Scene>>>({})
  // One deck per cast, kept between turns, so nothing repeats until all of it has played.
  const decks = useRef<Record<string, () => Scene>>({})
  const previous = useRef(greeting)
  const pending = useRef<Name | null>(null)
  useEffect(() => {
    // A non-interactive renderer can still show the full-body artwork.
    if (
      typeof window.matchMedia !== 'function' ||
      typeof ResizeObserver === 'undefined' ||
      typeof IntersectionObserver === 'undefined'
    )
      return
    const el = ref.current!,
      canvas = el.querySelector('canvas')!
    const cast = key.split('|') as Name[]
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (typeof motion.addEventListener !== 'function') return
    const poster = el.querySelector<HTMLElement>('.cast-poster')!
    const toggler = el.querySelector<HTMLButtonElement>('.cast-toggle')
    let live = true,
      running = false,
      visible = false,
      hold = false
    let clock = 0,
      last = 0,
      raf = 0,
      idleAt = 0
    let engine: ReturnType<typeof import('./choreography').pageStage> | undefined
    let shot: Shot | undefined
    const born = performance.now()
    const due = createPacer()
    const lengthOf = (s: Shot) =>
      duration(Object.values(s.responses ?? {}).includes('pack') ? 'pack' : s.story)
    const deal = (decks.current[key] ??= playlist(() =>
      company ? companyScenes(cast) : scenesFor(who, cast),
    ))
    const handOver = () => setFamily(family === 'wilder' ? 'fletcher' : 'wilder')
    // Someone typing, tapping or scrolling needs to see the page: hold the big scenes back.
    let usedAt = performance.now()
    const inUse = () =>
      performance.now() - usedAt < 6000 ||
      !!document.activeElement?.matches('input, select, textarea, [contenteditable]')
    const run = (name: Name, act: Story, scores?: Responses, tapped = false) => {
      if (!live || !engine || motion.matches) return
      const big =
        !scores &&
        !!spotlight &&
        takesOver(act) &&
        (tapped || spotlight === 'always' || (spotlight === 'idle' && !inUse()))
      const wait = celebrateAfter && (celebrateAfter - (performance.now() - born)) / 1000
      shot = {
        story: act,
        who: name,
        start: clock + Math.max(0, wait ?? 0),
        responses: scores,
        returns: rotate,
        big,
        finale: celebrateAfter !== undefined,
      }
      el.dataset.act = act
      el.dataset.lead = name
      el.dataset.big = String(big)
      idleAt = clock + duration(act) + (rotate ? 2 + Math.random() * 3 : 8 + Math.random() * 8)
      paint()
    }
    function next() {
      if (loop) return run(who, story)
      if (!rotate) return
      if (takesTurns && clock >= TURN[family]) return handOver()
      const scene = deal()
      run(scene.who, scene.story)
    }
    function schedule() {
      if (!raf && engine && live && visible && !hold && !motion.matches && !document.hidden)
        raf = requestAnimationFrame(tick)
    }
    function paint() {
      if (!engine) return
      engine.draw(clock, shot)
      schedule()
    }
    function tick(now: number) {
      raf = 0
      if (!visible || document.hidden || !live || hold || motion.matches) return
      const acting =
        !!shot &&
        (shot.finale ? finaleBusy(clock - shot.start) : clock - shot.start < lengthOf(shot))
      if (!due(now, last, acting)) {
        schedule()
        return
      }
      clock += last ? Math.min(0.15, (now - last) / 1000) : 0
      last = now
      if (shot && !shot.finale && clock - shot.start >= lengthOf(shot)) {
        const someLeft = Object.values(shot.responses ?? {}).includes('pack')
        if (someLeft || (shot.story === 'pack' && !shot.returns)) {
          // Keep the shot: it remembers who has gone. Anyone still here carries on idling.
          el.dataset.act = 'departed'
          if (!someLeft) {
            engine?.draw(clock, shot)
            return
          }
        } else {
          shot = undefined
          el.dataset.act = 'idle'
        }
      }
      if (!shot && clock >= idleAt) next()
      paint()
    }
    // Put a big scene away at once: its star must never be left frozen over the page.
    const cut = () => {
      if (!shot?.big) return
      shot = undefined
      el.dataset.act = 'idle'
      engine?.draw(clock, shot)
    }
    // Any tap, key or scroll sends the star back to the row.
    const used = () => {
      usedAt = performance.now()
      if (!shot?.big) return
      const exit = duration(shot.story) - 0.61
      if (clock - shot.start < exit) shot.start = clock - exit
    }
    const fit = () => {
      if (!live || !engine) return
      engine.fit()
      paint()
    }
    const resume = () => {
      last = 0
      schedule()
    }
    const showPoster = () => {
      el.dataset.renderer = 'poster'
      poster.hidden = false
      if (toggler) toggler.hidden = true
      engine?.dispose()
      engine = undefined
    }
    async function mount() {
      if (!live || running || engine || motion.matches || !visible) return
      running = true
      try {
        const [{ pageStage }, images] = await Promise.all([
          import('./choreography'),
          Promise.all(
            cast.map(async (id) => {
              const im = new Image()
              im.src = '/show/' + id + '.webp'
              await im.decode()
              return im
            }),
          ),
        ])
        if (!live || motion.matches) return
        engine = pageStage(canvas, cast, images)
        engine.fit()
        usedAt = performance.now()
        if (pending.current) {
          run(pending.current, 'welcome')
          pending.current = null
        } else if (cast.includes(who))
          run(who, story, responseKey ? JSON.parse(responseKey) : undefined)
        else run(cast[0], 'wave')
        poster.hidden = true
        el.dataset.renderer = 'live'
        if (toggler) toggler.hidden = false
      } catch {
        if (live) showPoster()
      } finally {
        running = false
      }
    }
    const motionChange = () => {
      if (motion.matches) showPoster()
      else void mount()
    }
    // Still artwork (reduced motion, no WebGL) changes over on a plain timer.
    const stills = takesTurns
      ? setInterval(() => el.dataset.renderer !== 'live' && handOver(), TURN[family] * 1000)
      : undefined
    controls.current = {
      cut,
      start(name, act, tapped) {
        last = 0
        hold = false
        setPaused(false)
        run(name, act, undefined, tapped)
      },
      pause(p) {
        hold = p
        if (p) cut()
        resume()
      },
    }
    const resize = new ResizeObserver(fit)
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) {
        void mount()
        resume()
      } else cut()
    })
    observer.observe(el)
    resize.observe(el)
    document.addEventListener('visibilitychange', resume)
    const uses = ['pointerdown', 'keydown', 'wheel'] as const
    if (spotlight) uses.forEach((e) => window.addEventListener(e, used, { passive: true }))
    motion.addEventListener('change', motionChange)
    canvas.addEventListener('webglcontextlost', showPoster)
    return () => {
      live = false
      controls.current = null
      cancelAnimationFrame(raf)
      clearInterval(stills)
      observer.disconnect()
      resize.disconnect()
      document.removeEventListener('visibilitychange', resume)
      uses.forEach((e) => window.removeEventListener(e, used))
      motion.removeEventListener('change', motionChange)
      canvas.removeEventListener('webglcontextlost', showPoster)
      showPoster()
    }
  }, [
    key,
    who,
    story,
    rotate,
    loop,
    spotlight,
    company,
    takesTurns,
    family,
    responseKey,
    celebrateAfter,
  ])
  useEffect(() => {
    if (greeting && previous.current !== undefined) {
      const newcomer = everyone.find(
        (name) =>
          greeting.split('|').includes(name) && !previous.current?.split('|').includes(name),
      )
      if (newcomer && !paused) {
        const theirs = companyOf(newcomer)
        if (takesTurns && theirs !== family) {
          // Their family comes on to welcome them.
          pending.current = newcomer
          controls.current?.cut()
          setFamily(theirs)
        } else if (ref.current?.dataset.renderer === 'live')
          controls.current?.start(newcomer, 'welcome')
        else pending.current = newcomer
      }
    }
    previous.current = greeting
  }, [greeting, paused, takesTurns, family])
  function trigger(id: Name) {
    // Taps deal from the character's own shuffled scenes. On results screens, leave out the
    // reactions, so a tap can't make it look like someone won or lost.
    const next = (taps.current[id] ??= playlist(() =>
      company || rotate ? scenesFor(id, ids, !responses) : [{ who: id, story }],
    ))
    const scene = next()
    controls.current?.start(company ? roster(scene.story, id)[0] : id, scene.story, true)
  }
  return (
    <div
      className={'cast-window ' + className}
      data-size={size}
      data-few={company && primary.length < 6}
      style={{ '--cast': primary.length } as CSSProperties}
      ref={ref}
      role="group"
      aria-label={
        label ??
        (primary === everyone
          ? 'The Wilder and Fletcher families'
          : companyOf(primary[0]) === 'fletcher'
            ? 'Fletcher family'
            : 'Wilder family')
      }
    >
      <div className="cast-poster" aria-hidden>
        {primary.map((name) => (
          <img key={name} src={art(name)} alt="" className={'poster-' + name} />
        ))}
      </div>
      <canvas aria-hidden />
      <div aria-hidden className="cast-glass" />
      <div aria-hidden className="cast-zz">
        z<sup>z</sup>
        <sup>Z</sup>
      </div>
      <div aria-hidden className="cast-string">
        {Array.from({ length: 28 }, (_, i) => (
          <i key={i} />
        ))}
      </div>
      {/* On the champion screen a tap would call people back who have already left. */}
      {(finale ? [] : primary).map((name) => (
        <button
          key={name}
          data-player={name}
          aria-label={'Animate ' + name}
          type="button"
          onClick={() => trigger(name)}
        >
          <span>{name}</span>
        </button>
      ))}
      {rotate && (
        <button
          type="button"
          className="cast-toggle"
          aria-label={paused ? 'Resume character animations' : 'Pause character animations'}
          onClick={() => {
            setPaused(!paused)
            controls.current?.pause(!paused)
          }}
        >
          {paused ? <Play /> : <Pause />}
        </button>
      )}
    </div>
  )
}
export function FamilyHeader() {
  return (
    <div className="family-header">
      <h1>
        <Marquee />
      </h1>
      <PageCast
        size="company"
        rotate
        spotlight="idle"
        story="straighten"
        who="Harriett"
        className="home-cast"
      />
      <div className="bulbs" aria-hidden />
    </div>
  )
}
export function WelcomeCast({ profile }: { profile?: Name | null }) {
  const who = profile ?? 'AutumnDog'
  return (
    <div className="cast-scenery" data-wilder-zone>
      <PageCast
        who={who}
        key={who}
        story="welcome"
        rotate
        spotlight="idle"
        className="welcome-cast"
        label={profile ? 'Welcome, ' + who : 'Welcome from AutumnDog'}
      />
    </div>
  )
}
export function LoadingCast({ caption = 'Joining the room…' }: { caption?: string }) {
  return (
    <div className="loading-cast" role="status">
      <div aria-hidden>
        {(['Ashley', 'Trey', 'Parker', 'AutumnDog'] as const).map((id) => (
          <img key={id} src={art(id)} alt="" className={'poster-' + id} />
        ))}
      </div>
      <p className="font-display text-primary">{caption}</p>
    </div>
  )
}
export function Corner({ who = 'Ashley' }: { who?: Name }) {
  return <img className="cast-corner" aria-hidden src={art(who)} alt="" />
}
