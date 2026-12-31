# Wilderdash

A retro bluffing game show for any group. The host runs the game from a laptop, a separate TV display shows
the action, and everyone plays from their phones by typing their name. Players don't need accounts.

This is the all-occasions copy of the family Christmas game (`wilder-christmas-trivia-26`): same rules and
screens, without the Christmas theme or the family characters.

Each round shows a weird word, a peculiar person, a bizarre movie, a strange set of initials, a piece of
ridiculous history or a curious oddity. Players either write the real answer or
make up a bluff good enough to fool everyone. Then they vote on a shuffled ballot of the real answer plus
all the bluffs.

## How to play

1. **Host:** open the site, pick the answer and vote timers (60 s / 30 s by default) and choose
   **Create a room**. The host console opens with a secret host key saved in this browser. Copy the
   **host recovery link** (Room & links tab) somewhere private.
2. **TV:** choose **Open TV display** and put that window on the TV. It shows the QR code and the room
   code.
3. **Players:** scan the QR code (or go to the site and type the code), then type a name. Names are unique
   in a room, and every player gets their own card color. Each phone remembers its player, so a locked screen or a reload reconnects them. On a new
   phone the host can make a **rejoin link** from the Players list.
4. The host starts the show. Each round goes **answer → host review → read answers → vote → reveal**.
   - **Answer** and **vote** are timed.
   - In **host review** the host approves answers that mean the same as the real one.
   - In **read answers** the ballot is locked and shuffled, and the host reads every lettered answer
     aloud. Voting only opens when the host presses **Start voting**, and then the full vote timer runs.

   The host can pause a timer, add 15 seconds, or move on early at any point.

### Scoring

| Event                                                                                         | Points        |
| --------------------------------------------------------------------------------------------- | ------------- |
| Your answer is correct (exact match, or the host approves it as equivalent). You skip voting. | 3             |
| You vote for the real answer                                                                  | 2             |
| Each player who votes for your bluff                                                          | 1             |
| Final round                                                                                   | everything ×2 |

You can't vote for your own answer. Identical bluffs are merged into one ballot entry, and every author
gets the points. Each player gets one vote per round. Points are written to a ledger with one row per
player, round and reason, so a round can't be scored twice.

### Question bank

Every room starts with a copy of the questions in `src/server/seed.ts`, each with a source link. **That is
only a six-question starter for now**; the full set still has to be added. The categories are Weird Words,
Peculiar People, Bizarre Movies, Strange Initials, Ridiculous History, Curious Oddities and Mystery Movie
Posters (no posters yet).

A game is 15 rounds by default. In the **Question bank** tab the host can add, edit, delete, verify and
star questions, and choose how questions are picked:

- **Random:** each round draws an unused question, rotating through the categories.
- **Host Selected:** the host picks and orders up to 30 questions. The list sets the number of rounds.
- **Host’s Choice:** the host picks each next question after the previous reveal.

The bank is only visible with the host key. The TV and the phones only see a prompt, and they see its
answer only after the reveal.

**Mystery Movie Posters** (needs artwork before it can be used): players see a repainted poster with no title. They write both the movie title
and its basic storyline. An answer only matches automatically when both match (alternate titles count, and
the year is optional). The host can approve close paraphrases during review. The original poster appears
at the reveal.

### Game over recap

When the game ends, the TV, the phones and the host console show the whole game under the winner: a
scorecard with everyone's points in each round, then a board per question with the real answer, what each
player wrote, who they voted for, who they fooled and their points. The TV rolls down through it by itself
about 15 seconds after the champion is named, then starts over. Any click, key or scroll stops that.

### Saved answers

The host's **Answers** tab lists every revealed round: the real answer, what each player wrote, who they
voted for, who they fooled and their points. **Download spreadsheet** saves it as a CSV file for Google
Sheets, Numbers or Excel. **Play again** stores the finished game first, and it stays in the same tab
under its date. Players can only be removed before a game starts or after it ends. Removing one deletes
their answers from the current game (a bluff that reached the ballot stays, under "Former player"), so
download first if you want to keep them.

### Demo mode

Tick **Demo mode** when creating a room to add three robot "Demo Bot" players that answer and vote on
their own. Demo rooms show a **DEMO MODE** banner on every screen.

## Tech

- **TanStack Start** (React 19, Vite, Tailwind CSS 4, shadcn/ui), deployed on **Netlify**
- **Server routes** in `src/routes/api.*.ts`, which run as Netlify Functions
- **Netlify Database** (managed Postgres) through **Drizzle ORM**, with locked transactions for every
  game change
- `qrcode` to draw the join QR codes in the browser

## Running locally

```bash
pnpm install
netlify dev --port 8889                       # app + local database emulation
env -u NETLIFY_DB_URL netlify db migrations apply   # first run: create the tables locally
```

Then open http://localhost:8889.

Without the Netlify CLI you can use any Postgres 16. Apply each `migration.sql` under
`netlify/database/migrations/` in order, then run:

```bash
NETLIFY_DEV=1 NETLIFY_DB_DRIVER=server NETLIFY_DB_URL=postgres://user@localhost:5432/wilderdash pnpm dev
```

`NETLIFY_DEV=1` stops the Netlify Vite plugin from replacing `NETLIFY_DB_URL` with its own emulated
database.

### Tests

```bash
pnpm test                                    # unit tests for the scoring and ballot rules
pnpm lint && pnpm typecheck && pnpm format:check
node scripts/smoke-test.mjs http://localhost:8889   # multi-device end-to-end game against a running site
node scripts/question-modes.mjs http://localhost:8889   # Random, Host Selected and Host's Choice
```

The smoke test simulates a host, a TV and four phones. It covers auth, validation, approvals, voting
rules, exact scores, the double-points final, timers, concurrent requests, players staying in the game,
and ballot fairness over 60 rounds. Point it at a deployed URL to test production. Each run creates five
small test rooms and takes about a minute.

### Database changes

Edit `db/schema.ts`, then run `npx drizzle-kit generate --name <what_changed>`. Netlify applies
migrations from `netlify/database/migrations/` automatically on deploy.
