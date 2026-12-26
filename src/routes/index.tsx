import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { toast } from 'sonner'
import { Gift, Smartphone, Tv } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { FamilyCast } from '@/components/game/FamilyGallery'
import { FamilyHeader, PageCast } from '@/components/game/show/PageCast'
import { Bulbs } from '@/components/game/ShowTitle'
import { api, tokens } from '@/lib/api'
import { FAMILIES, POINTS } from '@/lib/game-logic'

export const Route = createFileRoute('/')({
  component: Home,
})

function Home() {
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [bluff, setBluff] = useState(60)
  const [vote, setVote] = useState(30)
  const [demo, setDemo] = useState(false)
  const [creating, setCreating] = useState(false)

  async function createRoom(e: React.FormEvent) {
    e.preventDefault()
    setCreating(true)
    try {
      const r = await api<{ code: string; hostToken: string }>('/api/rooms', {
        method: 'POST',
        body: { bluffSeconds: bluff, voteSeconds: vote, demo },
      })
      tokens.setHost(r.code, r.hostToken)
      navigate({ to: '/host/$code', params: { code: r.code } })
    } catch (err) {
      toast.error((err as Error).message)
      setCreating(false)
    }
  }

  function join(e: React.FormEvent) {
    e.preventDefault()
    const c = code.toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (c.length < 4) {
      toast.error('Enter the room code shown on the TV.')
      return
    }
    navigate({ to: '/play/$code', params: { code: c } })
  }

  return (
    <main data-wilder-zone="" className="live-home mx-auto max-w-content px-4 sm:px-6 py-4 md:py-5">
      <Bulbs className="mb-3" />
      <FamilyHeader />
      <p className="mx-auto mt-3 max-w-reading text-center text-base text-muted-foreground">
        Fifteen rounds of weird words, peculiar people, bizarre movies, strange initials and
        ridiculous history. Fake an answer, fool the family, find the truth.
      </p>

      <div className="forms mt-6 grid gap-8 md:grid-cols-[1.1fr_1fr]">
        <form onSubmit={join} className="marquee p-6 md:p-8 space-y-4" aria-labelledby="join-h">
          <h2 id="join-h" className="font-display text-2xl text-primary flex items-center gap-2">
            <Smartphone aria-hidden /> Join on your phone
          </h2>
          <p className="text-muted-foreground">Scan the QR on the TV, or type the room code.</p>
          <div className="space-y-2">
            <Label htmlFor="code">Room code</Label>
            <Input
              id="code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              inputMode="text"
              maxLength={8}
              placeholder="ABCDE"
              className="h-14 text-center font-display text-3xl tracking-[0.3em] bg-black/25"
            />
          </div>
          <Button type="submit" size="lg" className="w-full h-12 text-lg font-display">
            Join the game
          </Button>
        </form>

        <form
          onSubmit={createRoom}
          className="card-panel p-6 md:p-8 space-y-4"
          aria-labelledby="host-h"
        >
          <h2 id="host-h" className="font-display text-2xl text-primary flex items-center gap-2">
            <Tv aria-hidden /> Host a game
          </h2>
          <p className="text-muted-foreground text-sm">
            Run the show from this laptop and put the TV display on the big screen. You get a
            private host key — keep this tab, or save the host recovery link.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="bluff">Answer time (sec)</Label>
              <Input
                id="bluff"
                type="number"
                min={15}
                max={300}
                value={bluff}
                onChange={(e) => setBluff(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="vote">Vote time (sec)</Label>
              <Input
                id="vote"
                type="number"
                min={10}
                max={180}
                value={vote}
                onChange={(e) => setVote(Number(e.target.value))}
              />
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-md bg-black/20 p-3">
            <Switch id="demo" checked={demo} onCheckedChange={setDemo} />
            <Label htmlFor="demo" className="flex-col items-start leading-snug">
              <span>Demo mode</span>
              <span className="font-normal text-muted-foreground text-xs">
                Adds three robot elves that answer and vote, so you can try it alone. Clearly
                labeled “DEMO”.
              </span>
            </Label>
          </div>
          <div className="cast-push" data-wilder-zone="">
            <PageCast story="push" who="Jimmy" loop />
            <Button
              type="submit"
              size="lg"
              variant="secondary"
              disabled={creating}
              className="w-full h-12 text-lg font-display"
            >
              <span>
                <Gift aria-hidden /> {creating ? 'Building the set…' : 'Create a room'}
              </span>
            </Button>
          </div>
        </form>
      </div>

      <section className="mt-10" aria-labelledby="cast-h">
        <h2
          id="cast-h"
          className="mb-5 text-center font-display text-sm uppercase tracking-[0.3em] text-secondary-foreground"
        >
          Starring
        </h2>
        {/* Smaller on phones, so the join form stays near the top. */}
        <div className="space-y-6">
          {FAMILIES.map(({ key, title }) => (
            <div key={key}>
              <h3 className="mb-3 text-center font-display text-xl text-primary">{title}</h3>
              <FamilyCast
                family={key}
                size="lg"
                avatarClassName="md:size-24"
                className="mx-auto grid max-w-sm grid-cols-3 justify-items-center sm:flex sm:max-w-none md:gap-x-5"
              />
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10 card-panel p-6" aria-labelledby="rules-h">
        <h2 id="rules-h" className="font-display text-xl text-primary mb-3">
          How scoring works
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <li className="rounded-md bg-black/20 p-3">
            <strong className="font-display text-primary text-lg">+{POINTS.correctAnswer}</strong>{' '}
            write the real answer (the host approves close matches) — you skip the vote.
          </li>
          <li className="rounded-md bg-black/20 p-3">
            <strong className="font-display text-primary text-lg">+{POINTS.correctVote}</strong>{' '}
            vote for the real answer.
          </li>
          <li className="rounded-md bg-black/20 p-3">
            <strong className="font-display text-primary text-lg">+{POINTS.fooledPerPlayer}</strong>{' '}
            for every player fooled by your bluff.
          </li>
          <li className="rounded-md bg-black/20 p-3">
            <strong className="font-display text-primary text-lg">×2</strong> everything in the
            final round.
          </li>
        </ul>
      </section>
      <Bulbs className="mt-10" />
    </main>
  )
}
