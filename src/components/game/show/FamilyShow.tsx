import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { Name } from './faces'
import { specialties } from './moves'
import { Marquee } from './Marquee'
import {
  durationOf,
  location,
  names,
  sizes,
  type Action,
  type Take,
  partner,
  buildStage,
} from './stage'
import './show.css'

export type CastEvent = { responses?: import('./reactions').Reactions; who: Name; action: Action }
export type AssetList = Record<string, string>
export const moves = {
  signature: 'Signature',
  duet: 'Duet',
  peek: 'Peek',
  victory: 'Victory',
  bluff: 'Fooled you',
  oops: 'Wrong answer',
  waiting: 'Time’s up',
} as const
type Mode = 'theatre' | 'lobby' | 'intro' | 'score'
const groupShow: CastEvent[] = [
  { action: 'duet', who: 'Harriett' },
  { action: 'snow', who: 'Jamie' },
  { action: 'dog', who: 'AutumnDog' },
  { action: 'photo', who: 'Autumn' },
  { action: 'duet', who: 'Trey' },
  { action: 'signature', who: 'Richard' },
  { action: 'duet', who: 'Parker' },
]
function eventFor(who: Name, action: Action): CastEvent {
  if (action === 'duet' && ['Jamie', 'Jimmy'].includes(who)) return { who, action: 'snow' }
  if (action === 'duet' && ['AutumnDog', 'Ben'].includes(who)) return { who, action: 'dog' }
  return { who, action }
}
function caption(e: CastEvent) {
  switch (e.action) {
    case 'intro':
      return 'The Wilder family'
    case 'duet':
      return e.who + ' & ' + names[partner[names.indexOf(e.who)]]
    case 'dog':
      return 'Ben & AutumnDog'
    case 'photo':
      return 'Family photo'
    case 'snow':
      return 'Jamie & Jimmy'
    case 'signature':
      return e.who + ' · ' + specialties[e.who]
    default:
      return e.who + ' · ' + (moves[e.action as keyof typeof moves] ?? 'Welcome!')
  }
}
type Player = { play: (e: CastEvent) => void; pause: (p: boolean) => void; skip: () => void }
export function FamilyShow({
  mode = 'theatre',
  assets,
  signal,
  onDone,
}: {
  mode?: Mode
  assets?: AssetList
  signal?: CastEvent
  onDone?: () => void
}) {
  const stage = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null)
  const api = useRef<Player | null>(null),
    done = useRef(onDone)
  const choice = useRef<Action>('signature')
  const [paused, setPaused] = useState(false),
    [fallback, setFallback] = useState(false)
  const [current, change] = useState<CastEvent | null>(null)
  const [ready, setReady] = useState(false)
  const [selection, select] = useState<keyof typeof moves>('signature')
  const [hover, setHover] = useState('')
  const strip = mode === 'lobby' || mode === 'score'
  useEffect(() => {
    done.current = onDone
  }, [onDone])
  useEffect(() => {
    const element = stage.current!,
      screen = canvas.current!
    const title = element.querySelector<HTMLElement>('.wd-logo')
    const world = element.querySelector<HTMLElement>('.wd-world')!
    const buttons = Array.from(element.querySelectorAll<HTMLElement>('.wd-hit'))
    const effect = element.querySelector<HTMLElement>('.wd-splat')
    const flash = element.querySelector<HTMLElement>('.wd-flash')
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const snow = Array.from(element.querySelectorAll<HTMLElement>('.wd-snow i'))
    let stopped = false,
      disposed = false,
      finished = false,
      hold = false,
      visible = true
    let engine: ReturnType<typeof buildStage> | undefined
    let time = 0,
      prev = 0,
      frame = 0,
      autoAt = 12,
      loop = 0
    let take: Take | undefined, pending: CastEvent | undefined
    let deck = Array.from(groupShow)
    const link = (key: string) => assets?.[key] ?? '/show/' + key + '.webp'
    function finish() {
      if (finished || disposed) return
      finished = true
      if (mode === 'intro') {
        stopped = true
        done.current?.()
      }
    }
    let width = 1,
      heightPx = 1
    function size() {
      const w = element.clientWidth,
        h = element.clientHeight
      if (!w || !h) return
      width = w
      heightPx = h
      engine?.resize(w, h, window.devicePixelRatio || 1)
      buttons.forEach((button, i) => {
        const p = location(i, w / h, strip),
          height = p.h * sizes[i] * h
        const width =
          i === 9
            ? height * 0.57
            : Math.min(w * (w / h >= 1.23 || strip ? 0.103 : 0.218), height * 0.48)
        const hitH = i === 9 ? height * 0.58 : height
        Object.assign(button.style, {
          left: p.x * w + 'px',
          top: p.y * h + 'px',
          width: width + 'px',
          height: hitH + 'px',
          zIndex: String(10 + i),
        })
        button.style.setProperty('--wd-h', height + 'px')
      })
      if (engine) paint()
    }
    function play(event: CastEvent) {
      if (stopped || disposed) return
      if (!engine) {
        pending = event
        return
      }
      take = { ...event, start: time, duration: durationOf(event.action) }
      change(event)
      setHover('')
      hold = false
      setPaused(false)
      autoAt = time + take.duration + 10
      paint()
      schedule()
    }
    function skip() {
      take = undefined
      change(null)
      autoAt = time + 11
      finish()
      paint()
    }
    function paint() {
      if (!engine || disposed || stopped) return
      const d = engine.frame(time, take, strip)
      buttons.forEach((b, i) => {
        const pos = d.placement[i],
          home = location(i, width / heightPx, strip)
        const scale = pos.scale / (home.h * sizes[i])
        const dx = (pos.x - home.x) * width,
          dy = (pos.y - home.y) * heightPx
        b.style.transform = `translate(-50%,-100%) translate(${dx}px,${dy}px) scale(${scale})`
        b.style.zIndex = String(10 + i + (pos.front > 0.2 ? 10 : 0))
      })
      const age = time - (take?.start ?? 0)
      const intro = take?.action === 'intro'
      const zoom =
        take &&
        ['duet', 'signature', 'peek', 'victory', 'bluff', 'waiting', 'oops'].includes(take.action)
      const grow = intro ? Math.min(1, age / 0.61) : 1
      const scale = 1 - 0.65 * (1 - grow) ** 3 + Math.sin(grow * Math.PI) * 0.061
      if (title)
        title.style.transform =
          'translateX(-50%) rotate(' +
          d.angle +
          'deg) scale(' +
          scale * (zoom ? 1 - 0.24 * d.focus : 1) +
          ')'
      world.style.transform = d.impact
        ? 'translate(' + d.impact * 6 + 'px,' + d.impact * 3 + 'px)'
        : ''
      if (effect) effect.style.opacity = String(d.splash)
      if (flash) flash.style.opacity = String(d.flash)
      if (!media.matches)
        snow.forEach((el, i) => {
          const y = (i * 0.382 + time * (0.041 + (i % 6) * 0.008)) % 1
          el.style.transform =
            'translate(' + Math.sin(i + time * 0.7) * 12 + 'px,' + (y * 103 - 2) + 'cqh)'
        })
    }
    function schedule() {
      if (frame || hold || stopped || disposed || !visible || document.hidden || !engine) return
      if ((media.matches || mode === 'score') && !take) return
      frame = requestAnimationFrame(tick)
    }
    function tick(now: number) {
      frame = 0
      if (disposed || hold || stopped || !visible || document.hidden) return
      if (prev && now - prev < 1000 / (take ? 61 : 31)) {
        schedule()
        return
      }
      time += prev ? Math.min(0.12, (now - prev) / 1000) : 0
      prev = now
      if (take && time >= take.start + take.duration) skip()
      if (!media.matches && !take && time >= autoAt && mode !== 'score' && mode !== 'intro') {
        if (strip) play({ who: names[loop++ % 10], action: loop % 3 === 1 ? 'wave' : 'signature' })
        else {
          if (!deck.length) deck = Array.from(groupShow)
          const [next] = deck.splice(Math.floor(Math.random() * deck.length), 1)
          play(next)
        }
      }
      paint()
      schedule()
    }
    const resume = () => {
      prev = 0
      schedule()
    }
    const reduce = () => {
      if (media.matches) {
        take = undefined
        change(null)
        finish()
        paint()
      }
      resume()
    }
    function keyboard(e: KeyboardEvent) {
      if (
        mode === 'intro' &&
        (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ' || e.key.startsWith('Arrow'))
      ) {
        e.preventDefault()
        skip()
      } else if (mode === 'theatre' && e.key === 'Escape') skip()
    }
    function fail() {
      if (disposed) return
      stopped = true
      buttons.forEach((b) => {
        b.style.transform = ''
        b.style.zIndex = ''
      })
      if (title) title.style.transform = ''
      world.style.transform = ''
      if (flash) flash.style.opacity = '0'
      if (effect) effect.style.opacity = '0'
      setFallback(true)
      setReady(true)
      change(null)
      finish()
    }
    const resize = new ResizeObserver(size)
    const observer = new IntersectionObserver(([v]) => {
      visible = v.isIntersecting
      resume()
    })
    resize.observe(element)
    observer.observe(element)
    document.addEventListener('visibilitychange', resume)
    window.addEventListener('keydown', keyboard)
    media.addEventListener('change', reduce)
    screen.addEventListener('webglcontextlost', fail)
    api.current = {
      play,
      skip,
      pause(value) {
        hold = value
        setPaused(value)
        resume()
      },
    }
    size()
    const timeout = window.setTimeout(fail, 10000)
    async function load() {
      if (media.matches && mode === 'intro') {
        finish()
        return
      }
      const photos = await Promise.all(
        names.map(async (id) => {
          const photo = new Image()
          photo.src = link(id)
          await photo.decode()
          return photo
        }),
      )
      if (stopped || disposed) return
      engine = buildStage(screen, photos)
      size()
      setReady(true)
      if (!media.matches) {
        if (pending) play(pending)
        else if (!strip) play({ action: 'intro', who: 'Ashley' })
      }
      schedule()
    }
    load()
      .catch(fail)
      .finally(() => window.clearTimeout(timeout))
    return () => {
      disposed = true
      api.current = null
      cancelAnimationFrame(frame)
      window.clearTimeout(timeout)
      document.removeEventListener('visibilitychange', resume)
      window.removeEventListener('keydown', keyboard)
      media.removeEventListener('change', reduce)
      screen.removeEventListener('webglcontextlost', fail)
      observer.disconnect()
      resize.disconnect()
      engine?.dispose()
    }
  }, [assets, mode, strip])
  useEffect(() => {
    if (signal && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      api.current?.play(signal)
  }, [signal])
  const go = (who: Name, action: Action) => api.current?.play(eventFor(who, action))
  const bg = assets?.village ?? '/show/village.webp'
  return (
    <div
      className={'wd-stage wd-' + mode + (fallback ? ' wd-fallback' : '')}
      ref={stage}
      role={mode === 'intro' ? 'presentation' : 'group'}
      aria-label={mode === 'intro' ? undefined : 'Wilder family animations'}
      onClick={mode === 'intro' ? () => api.current?.skip() : undefined}
    >
      <div className="wd-world">
        {!strip && (
          <>
            <div className="wd-background" style={{ backgroundImage: 'url(' + bg + ')' }} />
            <div className="wd-snow" aria-hidden>
              {Array.from({ length: 68 }, (_, i) => (
                <i
                  key={i}
                  style={{
                    left: 100 * ((i * 0.618) % 1) + '%',
                    opacity: 0.2 + (i % 6) * 0.078,
                    width: 1.4 + (i % 5) * 0.79 + 'px',
                  }}
                />
              ))}
            </div>
            <div className="wd-logo">
              <Marquee />
            </div>
          </>
        )}
        <canvas ref={canvas} aria-hidden className="wd-gl" />
        {mode !== 'intro' &&
          names.map((n, i) => (
            <button
              type="button"
              className="wd-hit"
              key={n}
              disabled={fallback || !ready}
              aria-label={n + ' · ' + moves[selection]}
              onPointerEnter={() => setHover(n)}
              onPointerLeave={() => setHover('')}
              onFocus={() => setHover(n)}
              onBlur={() => setHover('')}
              onClick={() => go(n, choice.current)}
            >
              {fallback && (
                <img
                  alt={n}
                  style={{ '--wd-factor': i === 9 ? 0.757 : 1.067 } as CSSProperties}
                  src={assets?.[n + '-full'] ?? '/show/' + n + '-full.webp'}
                />
              )}
              {!fallback && <span>{n}</span>}
            </button>
          ))}
        <div className="wd-splat" aria-hidden />
        <div className="wd-flash" aria-hidden />
      </div>
      {mode === 'intro' && (
        <button type="button" className="wd-skip" aria-label="Skip intro">
          Skip
        </button>
      )}
      {mode === 'theatre' && !fallback && (
        <div className="wd-rail">
          <div className="wd-caption" role="status">
            {hover || (current ? caption(current) : 'Tap a character to play')}
          </div>
          <div className="wd-controls">
            <button
              type="button"
              aria-label={paused ? 'Resume' : 'Pause'}
              onClick={() => api.current?.pause(!paused)}
            >
              <svg viewBox="0 0 24 24" aria-hidden>
                <path
                  fill="currentColor"
                  d={paused ? 'M6 3L21 12 6 21Z' : 'M5 4H10V20H5ZM14 4H19V20H14Z'}
                />
              </svg>
            </button>
            <button
              type="button"
              onClick={() =>
                current?.action === 'intro' ? api.current?.skip() : go('Ashley', 'intro')
              }
            >
              {current?.action === 'intro' ? 'Skip' : 'Replay'}
            </button>
            <label>
              <select
                aria-label="Move to play when you tap a character"
                value={selection}
                onChange={(e) => {
                  const item = e.target.value as keyof typeof moves
                  select(item)
                  choice.current = item
                  api.current?.skip()
                }}
              >
                {Object.entries(moves).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
              <svg aria-hidden viewBox="0 0 20 20">
                <path d="M5 7l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2.4" />
              </svg>
            </label>
            <button type="button" onClick={() => go('Jamie', 'snow')}>
              Snowball fight
            </button>
            <button type="button" onClick={() => go('Autumn', 'photo')}>
              Photo
            </button>
          </div>
        </div>
      )}
      {mode === 'theatre' && fallback && (
        <div className="wd-cinema">
          <video controls playsInline preload="metadata" aria-label="Family intro video">
            <source
              media="(orientation: portrait)"
              src={assets?.phone ?? '/show/phone.mp4'}
              type="video/mp4"
            />
            <source src={assets?.intro ?? '/show/intro.mp4'} type="video/mp4" />
          </video>
          <p>Enable WebGL for interactive moves.</p>
        </div>
      )}
    </div>
  )
}
export function LiveIntro({ onDone }: { onDone: () => void }) {
  return <FamilyShow mode="intro" onDone={onDone} />
}
