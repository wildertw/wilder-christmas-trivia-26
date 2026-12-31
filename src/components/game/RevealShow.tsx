import { ballotLetter } from '@/lib/game-logic'
import { REVEAL_BEATS, type RevealShowState } from '@/lib/reveal-show'
import type { PlayerTag, PublicRound, RevealOption } from '@/lib/types'
import { beatAt, cn } from '@/lib/utils'
import { CheckCircle2, PenLine, Users } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { Avatar, usePlayerCard } from './Avatar'

const { pickersMs, verdictMs, authorsMs, spottedMs } = REVEAL_BEATS

/** A big avatar + name, readable from across the room. `at` is when it pops in. */
function BigTag({ tag, at }: { tag: PlayerTag; at: number }) {
  const card = usePlayerCard()
  return (
    <li
      style={{ ...beatAt(at), ...card(tag.name) }}
      className="beat inline-flex items-center gap-4 rounded-full py-1.5 pl-1.5 pr-6 text-4xl font-semibold"
    >
      <Avatar name={tag.name} size="xl" className="size-20" />
      {tag.name}
    </li>
  )
}

/** Names pop in one after another. A big party speeds up, so the row is never late. */
function TagRow({ tags, label, at }: { tags: PlayerTag[]; label: string; at: number }) {
  const gap = Math.min(120, 600 / tags.length)
  return (
    <ul className="flex flex-wrap justify-center gap-3" aria-label={label}>
      {tags.map((t, i) => (
        <BigTag key={t.id} tag={t} at={at + i * gap} />
      ))}
    </ul>
  )
}

function authorsOf(o: RevealOption) {
  return o.authorTags.length ? o.authorTags.map((t) => t.name).join(' & ') : 'unknown'
}

/**
 * The top of a picked answer, before anyone knows if it's true: the answer, then who picked it.
 * Bluffs and the truth both open with exactly this.
 */
function Mystery({ letter, text }: { letter: string; text: string }) {
  return (
    <p className="text-5xl md:text-6xl font-semibold leading-tight">
      <span className="font-display text-primary mr-4">{letter}</span>
      {text}
    </p>
  )
}
const PILL = 'rounded-full px-6 py-1.5 font-display text-3xl tracking-widest'
function TruthOrBluff() {
  return <span className={cn(PILL, 'bg-black/25 text-primary')}>TRUTH OR BLUFF?</span>
}
function PickedBy({ count }: { count: number }) {
  return (
    <span className="beat flex items-center gap-3" style={beatAt(pickersMs)}>
      <Users className="size-10" aria-hidden />
      {count ? `Picked by ${count}` : 'Nobody picked it…'}
    </span>
  )
}
const WRITTEN_BY = 'space-y-3 border-t border-border pt-5'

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
        <div className="jolt relative" style={beatAt(verdictMs + 160)}>
          <div className="card-panel px-8 py-10 space-y-8 text-center">
            <div className="swap">
              <div className="beat-out" style={beatAt(verdictMs)} aria-hidden>
                <TruthOrBluff />
              </div>
              <span className={cn(PILL, 'stamp bg-secondary')} style={beatAt(verdictMs)}>
                BLUFF!
              </span>
            </div>
            <Mystery letter={ballotLetter(indexOf.get(o.id) ?? 0)} text={o.text} />
            <div className="space-y-3">
              <div className="swap font-display text-4xl text-primary">
                <div className="beat-out" style={beatAt(verdictMs)} aria-hidden>
                  <PickedBy count={o.voterTags.length} />
                </div>
                <p className="beat flex items-center gap-3" style={beatAt(verdictMs + 160)}>
                  <Users className="size-10" aria-hidden />
                  Fooled {o.voterTags.length}
                </p>
              </div>
              <TagRow tags={o.voterTags} label="Fell for it" at={pickersMs + 120} />
            </div>
            <div className={cn(WRITTEN_BY, 'fade-beat')} style={beatAt(authorsMs)}>
              <p className="flex items-center justify-center gap-2 text-3xl text-muted-foreground">
                <PenLine className="size-7" aria-hidden />
                Written by
              </p>
              {o.authorTags.length ? (
                <TagRow tags={o.authorTags} label="Written by" at={authorsMs + 200} />
              ) : (
                <p className="text-3xl">unknown</p>
              )}
            </div>
          </div>
          <div className="fade-beat miss-ring" style={beatAt(verdictMs + 160)} aria-hidden />
        </div>
      )
    }
  } else if (step.kind === 'truth') {
    const o = step.optionId ? byId.get(step.optionId) : undefined
    const spotted = o?.voterTags ?? []
    const answer = (
      <div className="answer-card flex flex-col justify-center gap-6 px-8 py-10 text-center">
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
            <TagRow tags={spotted} label="Spotted the truth" at={spottedMs} />
          </div>
        )}
        {r.correctTags.length > 0 && (
          <div className="space-y-2">
            <p className="text-3xl font-semibold">Knew it outright</p>
            <TagRow tags={r.correctTags} label="Knew it outright" at={spottedMs + 300} />
          </div>
        )}
        {spotted.length === 0 && r.correctTags.length === 0 && (
          <p className="beat text-4xl font-semibold" style={beatAt(spottedMs)}>
            Nobody found it. The bluffers win this one!
          </p>
        )}
      </div>
    )
    // Opens as the same green card as a bluff, then turns over. The space for "Written by" is held
    // open, so the two cards can't be told apart by their size.
    body = (
      <div className="flip" style={beatAt(verdictMs)}>
        <div className="flip-front card-panel px-8 py-10 space-y-8 text-center" aria-hidden>
          <div className="swap">
            <TruthOrBluff />
          </div>
          <Mystery
            letter={o ? ballotLetter(indexOf.get(o.id) ?? 0) : ''}
            text={o?.text ?? r.answer}
          />
          <div className="space-y-3">
            <div className="swap font-display text-4xl text-primary">
              <PickedBy count={spotted.length} />
            </div>
            <TagRow tags={spotted} label="Picked by" at={pickersMs + 120} />
          </div>
          <div className={cn(WRITTEN_BY, 'invisible')}>
            <p className="text-3xl">&nbsp;</p>
            <div className="h-[92px]" />
          </div>
        </div>
        <div className="flip-back">
          {answer}
          <div className="halo" style={beatAt(verdictMs + 550)} aria-hidden />
        </div>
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
