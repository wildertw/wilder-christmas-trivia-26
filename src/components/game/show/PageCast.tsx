import { useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import type { Name } from './faces'
import {
  stageOrder,
  house,
  first,
  duet,
  surprises,
  duration,
  roster,
  type Responses,
  type Story,
} from './program'
import type { Shot } from './choreography'
import { Marquee } from './Marquee'
import './pages.css'

type Size = 'company' | 'solo' | 'pair'
type Props = {
  who?: Name
  story?: Story
  size?: Size
  className?: string
  rotate?: boolean
  label?: string
  responses?: Responses
  greeting?: string
}
const art = (id: Name) => '/show/' + id + '-full.webp'
type Commands = { start: (who: Name, story: Story) => void; pause: (paused: boolean) => void }
export function PageCast({
  who = 'Trey',
  story = 'welcome',
  size = 'solo',
  className = '',
  rotate = false,
  label,
  greeting,
  responses,
}: Props) {
  const ref = useRef<HTMLDivElement>(null),
    controls = useRef<Commands | null>(null)
  const [paused, setPaused] = useState(false)
  const company = size === 'company'
  const primary = company ? stageOrder : size === 'pair' ? roster(story, who) : [who]
  const ids = Array.from(
    new Set([...primary, ...(rotate && !company ? roster(duet(who), who) : [])]),
  )
  const responseKey = JSON.stringify(responses)
  const key = ids.join('|')
  const tapCounts = useRef<Partial<Record<Name, number>>>({})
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
    let bag: Story[] = [],
      round = 0
    const run = (name: Name, act: Story, scores?: Responses) => {
      if (!live || !engine || motion.matches) return
      shot = { story: act, who: name, start: clock, responses: scores }
      el.dataset.act = act
      el.dataset.lead = name
      idleAt = clock + duration(act) + 5 + Math.random() * 6
      paint()
    }
    function next() {
      if (!rotate) return
      if (company) {
        if (!bag.length) bag = round++ === 0 ? house.filter((x) => x !== story) : [...house]
        const pool = Math.random() < 0.095 ? surprises : bag
        const k = Math.floor(Math.random() * pool.length)
        const act = pool[k]
        if (pool === bag) bag.splice(k, 1)
        run(roster(act, who)[0], act)
      } else {
        const solo: Story[] = [duet(who), 'waiting', first[who], 'wave']
        run(who, solo[round++ % solo.length])
      }
    }
    function schedule() {
      if (
        !raf &&
        engine &&
        live &&
        visible &&
        !hold &&
        !motion.matches &&
        !document.hidden &&
        (rotate || shot)
      )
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
      if (last && now - last < 1000 / (shot ? 51 : 20)) {
        schedule()
        return
      }
      clock += last ? Math.min(0.15, (now - last) / 1000) : 0
      last = now
      if (
        shot &&
        clock - shot.start >=
          duration(Object.values(shot.responses ?? {}).includes('pack') ? 'pack' : shot.story)
      ) {
        if (shot.story === 'pack' || Object.values(shot.responses ?? {}).includes('pack')) {
          engine?.draw(clock, shot)
          el.dataset.act = 'departed'
          return
        }
        shot = undefined
        el.dataset.act = 'idle'
      }
      if (!shot && clock >= idleAt) next()
      paint()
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
        if (pending.current) {
          run(pending.current, 'welcome')
          pending.current = null
        } else run(who, story, responseKey ? JSON.parse(responseKey) : undefined)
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
    controls.current = {
      start(name, act) {
        last = 0
        hold = false
        setPaused(false)
        run(name, act)
      },
      pause(p) {
        hold = p
        resume()
      },
    }
    const resize = new ResizeObserver(fit)
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) {
        void mount()
        resume()
      }
    })
    observer.observe(el)
    resize.observe(el)
    document.addEventListener('visibilitychange', resume)
    motion.addEventListener('change', motionChange)
    canvas.addEventListener('webglcontextlost', showPoster)
    return () => {
      live = false
      controls.current = null
      cancelAnimationFrame(raf)
      observer.disconnect()
      resize.disconnect()
      document.removeEventListener('visibilitychange', resume)
      motion.removeEventListener('change', motionChange)
      canvas.removeEventListener('webglcontextlost', showPoster)
      showPoster()
    }
  }, [key, who, story, rotate, company, responseKey])
  useEffect(() => {
    if (greeting && previous.current !== undefined) {
      const newcomer = stageOrder.find(
        (name) =>
          greeting.split('|').includes(name) && !previous.current?.split('|').includes(name),
      )
      if (newcomer && !paused) {
        if (ref.current?.dataset.renderer === 'live') controls.current?.start(newcomer, 'welcome')
        else pending.current = newcomer
      }
    }
    previous.current = greeting
  }, [greeting, paused])
  function trigger(id: Name) {
    const n = tapCounts.current[id] ?? 0
    tapCounts.current[id] = n + 1
    const pool: Story[] = company
      ? [
          first[id],
          duet(id),
          id === 'AutumnDog'
            ? 'lights'
            : id === 'Parker'
              ? 'shake'
              : id === 'Trey'
                ? 'wall'
                : 'freeze',
        ]
      : rotate
        ? [first[id], duet(id), 'waiting']
        : [story]
    controls.current?.start(id, pool[n % pool.length])
  }
  return (
    <div
      className={'cast-window ' + className}
      data-size={size}
      ref={ref}
      role="group"
      aria-label={label ?? 'Wilder family'}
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
      {primary.map((name) => (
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
      <PageCast size="company" rotate story="straighten" who="Harriett" className="home-cast" />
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
