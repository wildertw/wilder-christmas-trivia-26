import { ballotLetter } from '@/lib/game-logic'
import type { RevealShowState } from '@/lib/reveal-show'
import type { PlayerTag, PublicRound, RevealOption } from '@/lib/types'
import { cn } from '@/lib/utils'
import { CheckCircle2, PenLine, Users } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { Avatar } from './Avatar'

/** A big avatar + name, readable from across the room. */
function BigTag({ tag }: { tag: PlayerTag }) {
  return (
    <li className="inline-flex items-center gap-4 rounded-full bg-black/25 py-1.5 pl-1.5 pr-6 text-4xl font-semibold">
      <Avatar profile={tag.profile} name={tag.name} size="xl" className="size-20" />
      {tag.name}
    </li>
  )
}

function TagRow({ tags, label }: { tags: PlayerTag[]; label: string }) {
  return (
    <ul className="flex flex-wrap justify-center gap-3" aria-label={label}>
      {tags.map((t) => (
        <BigTag key={t.id} tag={t} />
      ))}
    </ul>
  )
}

function authorsOf(o: RevealOption) {
  return o.authorTags.length ? o.authorTags.map((t) => t.name).join(' & ') : 'unknown'
}

const MIN_ZOOM = 0.4
/** Space kept under the card for the page padding and the row of bulbs. */
const BOTTOM_GAP = 40

/**
 * Shrink the card just enough to fit the screen. Each step is only up for a few seconds and
 * nobody can scroll a TV, so long bluffs or a big party must never push names off the bottom.
 */
function useFitToScreen(key: string) {
  const frame = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const fit = () => {
      if (!frame.current || !content.current || !card.current) return
      const top = frame.current.getBoundingClientRect().top + window.scrollY
      const space = Math.max(0, window.innerHeight - top - BOTTOM_GAP)
      frame.current.style.minHeight = `min(64vh, ${space}px)`
      // offsetHeight ignores the pop-in animation's transform.
      let zoom = 1
      card.current.style.zoom = '1'
      while (zoom > MIN_ZOOM && content.current.offsetHeight > space) {
        zoom = Math.max(MIN_ZOOM, zoom - 0.04)
        card.current.style.zoom = String(zoom)
      }
    }
    fit()
    window.addEventListener('resize', fit)
    // The display font can change line breaks once it loads.
    void document.fonts?.ready.then(fit)
    return () => window.removeEventListener('resize', fit)
  }, [key])
  return { frame, content, card }
}

/**
 * The TV's staged reveal: one card per step (intro, bluffs nobody picked, each picked bluff,
 * the truth), with a progress row. The full RevealBoard takes over once the show is done.
 */
export function RevealShow({ round, show }: { round: PublicRound; show: RevealShowState }) {
  const r = round.reveal
  const { frame, content, card } = useFitToScreen(`${round.number}:${show.index}`)
  if (!r) return null
  const indexOf = new Map(r.options.map((o, i) => [o.id, i]))
  const byId = new Map(r.options.map((o) => [o.id, o]))
  const step = show.step
  const bluffCount = r.options.filter((o) => !o.isTruth).length
  const visible = show.steps.filter((s) => s.kind !== 'board')

  let body: React.ReactNode = null
  if (step.kind === 'intro') {
    body = (
      <div className="marquee px-10 py-16 text-center space-y-6">
        <p className="font-display gold-text text-7xl md:text-8xl">Who got fooled?</p>
        <p className="text-4xl">
          {bluffCount} {bluffCount === 1 ? 'bluff' : 'bluffs'} and 1 truth. Eyes up here!
        </p>
      </div>
    )
  } else if (step.kind === 'unpicked') {
    const opts = step.optionIds.map((id) => byId.get(id)).filter((o) => !!o)
    body = (
      <div className="card-panel p-8 space-y-6">
        <p className="text-center font-display text-5xl md:text-6xl text-primary">
          Nobody fell for {opts.length === 1 ? 'this one' : 'these'}
        </p>
        <ul className={cn('grid gap-3', opts.length > 3 && 'md:grid-cols-2')}>
          {opts.map((o) => (
            <li key={o.id} className="rounded-lg bg-black/20 p-5">
              <p className="text-4xl font-semibold">
                <span className="font-display text-primary mr-3">
                  {ballotLetter(indexOf.get(o.id) ?? 0)}
                </span>
                {o.text}
              </p>
              <p className="mt-2 flex items-center gap-2 text-3xl text-muted-foreground">
                <PenLine className="size-7" aria-hidden />
                Bluff by <span className="text-foreground">{authorsOf(o)}</span>
              </p>
            </li>
          ))}
        </ul>
      </div>
    )
  } else if (step.kind === 'bluff') {
    const o = byId.get(step.optionId)
    if (o) {
      body = (
        <div className="card-panel border-secondary px-8 py-10 space-y-8 text-center">
          <div className="flex items-center justify-center gap-3">
            <span className="rounded-full bg-secondary px-6 py-1.5 font-display text-3xl tracking-widest">
              BLUFF
            </span>
          </div>
          <p className="text-5xl md:text-6xl font-semibold leading-tight">
            <span className="font-display text-primary mr-4">
              {ballotLetter(indexOf.get(o.id) ?? 0)}
            </span>
            {o.text}
          </p>
          <div className="space-y-3">
            <p className="flex items-center justify-center gap-3 font-display text-4xl text-primary">
              <Users className="size-10" aria-hidden />
              Fooled {o.voterTags.length}
            </p>
            <TagRow tags={o.voterTags} label="Fell for it" />
          </div>
          <div className="space-y-3 border-t border-border pt-5">
            <p className="flex items-center justify-center gap-2 text-3xl text-muted-foreground">
              <PenLine className="size-7" aria-hidden />
              Written by
            </p>
            {o.authorTags.length ? (
              <TagRow tags={o.authorTags} label="Written by" />
            ) : (
              <p className="text-3xl">unknown</p>
            )}
          </div>
        </div>
      )
    }
  } else if (step.kind === 'truth') {
    const o = step.optionId ? byId.get(step.optionId) : undefined
    const spotted = o?.voterTags ?? []
    body = (
      <div className="answer-card px-8 py-10 space-y-6 text-center">
        <p className="flex items-center justify-center gap-2 text-3xl font-bold uppercase tracking-[0.3em]">
          <CheckCircle2 className="size-8" aria-hidden />
          The real answer
        </p>
        <p className="font-display text-5xl md:text-6xl leading-tight">
          {o && <span className="mr-4 opacity-60">{ballotLetter(indexOf.get(o.id) ?? 0)}</span>}
          {r.answer}
        </p>
        {spotted.length > 0 && (
          <div className="space-y-2">
            <p className="text-3xl font-semibold">Spotted it</p>
            <TagRow tags={spotted} label="Spotted the truth" />
          </div>
        )}
        {r.correctTags.length > 0 && (
          <div className="space-y-2">
            <p className="text-3xl font-semibold">Knew it outright</p>
            <TagRow tags={r.correctTags} label="Knew it outright" />
          </div>
        )}
        {spotted.length === 0 && r.correctTags.length === 0 && (
          <p className="text-4xl font-semibold">Nobody found it. The bluffers win this one!</p>
        )}
      </div>
    )
  }

  return (
    <div ref={frame} className="flex min-h-[64vh] flex-col justify-center" aria-live="polite">
      <div ref={content} className="flex flex-col gap-6">
        {/* Keyed by step so each card pops in fresh. */}
        <div ref={card}>
          <div key={show.index} className="pop-in">
            {body}
          </div>
        </div>
        <div className="flex items-center justify-center gap-3" aria-hidden>
          {visible.map((_, i) => (
            <span
              key={i}
              className={cn(
                'h-3 rounded-full transition-all',
                i === show.index
                  ? 'w-12 bg-primary'
                  : i < show.index
                    ? 'w-3 bg-primary/60'
                    : 'w-3 bg-border',
              )}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
