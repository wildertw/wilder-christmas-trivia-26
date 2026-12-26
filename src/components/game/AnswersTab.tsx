import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { gameRecordCsv, type GameRecords } from '@/lib/game-record'
import { saveFile } from '@/lib/utils'
import { RecapBoard } from './GameRecap'

const CURRENT = 'current'
const savedLabel = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

/**
 * Host-only look back at every answer: the game in the room now, plus the ones "Play again" saved.
 * `version` changes whenever there may be something new to load (a reveal, or a new game).
 */
export function AnswersTab({
  code,
  token,
  version,
}: {
  code: string
  token: string | null
  version: string
}) {
  const [games, setGames] = useState<GameRecords | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)

  useEffect(() => {
    let stale = false
    api<GameRecords>(`/api/room/${code}/games`, { hostToken: token }).then(
      (data) => {
        if (stale) return
        setGames(data)
        setError(null)
      },
      (e) => {
        if (!stale) setError((e as Error).message)
      },
    )
    return () => {
      stale = true
    }
  }, [code, token, version, attempt])

  if (error) {
    return (
      <div role="alert" className="card-panel p-4 flex flex-wrap items-center gap-3">
        <p className="flex-1">Couldn’t load the answers. {error}</p>
        <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}>
          Try again
        </Button>
      </div>
    )
  }
  if (!games) {
    return <div className="card-panel h-64 animate-pulse motion-reduce:animate-none" aria-busy />
  }

  const list = [
    ...(games.current ? [{ id: CURRENT, label: 'This game', record: games.current }] : []),
    ...games.saved.map((g) => ({ id: g.id, label: savedLabel(g.savedAt), record: g.record })),
  ]
  const game = list.find((g) => g.id === picked) ?? list[0]
  if (!game) {
    return (
      <div className="card-panel p-5">
        <h2 className="font-display text-primary text-xl">No answers yet</h2>
        <p className="text-sm text-muted-foreground">
          Each round shows up here after its reveal, with everyone’s answers and votes.
        </p>
      </div>
    )
  }

  function download() {
    const name = game.id === CURRENT ? '' : `-${game.label.replace(/[^a-z0-9]+/gi, '-')}`
    // The byte-order mark makes Excel read the file as UTF-8.
    saveFile(
      `wilderdash-answers-${code}${name}.csv`,
      '\uFEFF' + gameRecordCsv(game.record),
      'text/csv',
    )
  }

  return (
    <div className="space-y-5">
      <div className="card-panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-primary text-xl">Everyone’s answers</h2>
          <p className="text-sm text-muted-foreground">
            {game.id === CURRENT
              ? 'Only you can see this page. “Play again” saves the finished game here first.'
              : `Only you can see this page. This game was saved ${game.label}.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {list.length > 1 && (
            <select
              aria-label="Choose a game"
              className="rounded-md border bg-background text-sm px-2 h-9"
              value={game.id}
              onChange={(e) => setPicked(e.target.value)}
            >
              {list.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.id === CURRENT ? g.label : `Saved ${g.label}`}
                </option>
              ))}
            </select>
          )}
          <Button onClick={download}>
            <Download aria-hidden /> Download spreadsheet
          </Button>
        </div>
      </div>
      <RecapBoard record={game.record} />
    </div>
  )
}
