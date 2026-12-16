# Wilder Christmas Balderdash 2026

A retro, red-green-and-gold Christmas game show for the Wilder family. The host runs the game from a
laptop, a separate TV display shows the action, and everyone plays from their phones. Players don't need
accounts.

Each round shows a weird word, a peculiar person, a bizarre movie, a strange set of initials or a piece of
ridiculous history. Players either write the real answer or make up a bluff good enough to fool everyone.
Then they vote on a shuffled ballot of the real answer plus all the bluffs.

## How to play

1. **Host:** open the site, pick the answer and vote timers (60 s / 30 s by default) and choose
   **Create a room**. The host console opens with a secret host key saved in this browser. Copy the
   **host recovery link** (Room & links tab) somewhere private.
2. **TV:** choose **Open TV display** and put that window on the TV. It shows the QR code and the room
   code.
3. **Players:** scan the QR code (or go to the site and type the code) and enter a name. Each phone
   remembers its player, so a locked screen or a reload reconnects them. On a new phone the host can
   make a **rejoin link** from the Players list.
4. The host starts the show. Each round goes **answer → host review → vote → reveal**. The host can pause
   the timer, add 15 seconds, or move on early at any point.

### Scoring

| Event | Points |
| --- | --- |
| Your answer is correct (exact match, or the host approves it as equivalent). You skip voting. | 3 |
| You vote for the real answer | 2 |
| Each player who votes for your bluff | 1 |
| Final round | everything ×2 |

You can't vote for your own answer. Identical bluffs are merged into one ballot entry, and every author
gets the points. Each player gets one vote per round. Points are written to a ledger with one row per
player, round and reason, so a round can't be scored twice.

### Question bank

Every room starts with 15 seeded questions, three per category, each with a source note. They are all
marked **Needs checking** until the host verifies them in the **Question bank** tab. The host can add,
edit, delete and verify questions. The bank is only visible with the host key. The TV and the phones
only see a prompt, and they see its answer only after the reveal.

### Demo mode

Tick **Demo mode** when creating a room to add three robot "Demo Elf" players that answer and vote on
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

### Tests

```bash
pnpm test                                    # unit tests for the scoring and ballot rules
node scripts/smoke-test.mjs http://localhost:8889   # multi-device end-to-end game against a running site
```

The smoke test simulates a host, a TV and four phones. It covers auth, validation, approvals, voting
rules, exact scores, the double-points final, timers and concurrent requests. Point it at a deployed URL
to test production. Each run creates two small test rooms.

### Database changes

Edit `db/schema.ts`, then run `npx drizzle-kit generate --name <what_changed>`. Netlify applies
migrations from `netlify/database/migrations/` automatically on deploy.
