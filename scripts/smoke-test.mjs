#!/usr/bin/env node
/**
 * End-to-end multi-device smoke test. Simulates a host, a TV and four phones
 * against a running deployment and checks the scoring rules and security rules.
 *
 *   node scripts/smoke-test.mjs http://localhost:8889
 *   node scripts/smoke-test.mjs https://<deploy-preview-url>
 */
import { isDeepStrictEqual } from 'node:util'

const BASE = (process.argv[2] || process.env.BASE_URL || 'http://localhost:8889').replace(/\/$/, '')
let failures = 0
const ok = (cond, msg) => {
  if (cond) console.log(`  ✔ ${msg}`)
  else {
    failures++
    console.log(`  ✘ ${msg}`)
  }
}

async function call(method, path, { body, host, player } = {}) {
  const headers = { 'content-type': 'application/json' }
  if (host) headers['x-host-token'] = host
  if (player) headers['x-player-token'] = player
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
  let data = null
  try {
    data = await res.json()
  } catch {
    /* non-JSON */
  }
  return { status: res.status, data }
}

const containsAnswer = (obj, answer) =>
  JSON.stringify(obj).toLowerCase().includes(answer.toLowerCase())
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const order = (ballot) => (ballot ?? []).map((o) => `${o.id}:${o.text}`).join('|')
const hostDo = (R, host, body) => call('POST', `${R}/host`, { host, body })
const leaksTruth = (obj) =>
  /"isTruth"|"is_truth"|"authorIds"|"author_ids"|"authors"|"authorTags"|"voterTags"|"correctTags"/.test(
    JSON.stringify(obj),
  )

async function main() {
  console.log(`Smoke testing ${BASE}\n`)
  console.log('Room setup')
  const created = await call('POST', '/api/rooms', { body: { bluffSeconds: 60, voteSeconds: 30 } })
  ok(created.status === 200 && created.data.code, 'host creates a room')
  const { code, hostToken } = created.data
  const R = `/api/room/${code}`

  ok((await call('GET', `${R}/bank`)).status === 401, 'bank is hidden without the host token')
  ok(
    (await call('GET', `${R}/bank`, { host: 'wrong' })).status === 401,
    'bank rejects a wrong host token',
  )
  ok((await call('GET', `${R}/games`)).status === 401, 'answers are hidden without the host token')
  ok((await call('GET', `${R}/host`)).status === 401, 'host state is hidden without the token')
  ok(
    (await call('POST', `${R}/host`, { body: { action: 'start' } })).status === 401,
    'host actions rejected without the token',
  )
  const bank = await call('GET', `${R}/bank`, { host: hostToken })
  ok(bank.status === 200 && bank.data.length === 94, 'bank seeded with 94 questions')
  ok(
    bank.data.every((q) => q.verified && q.sourceNote.startsWith('https://')),
    'seeded facts have supporting references',
  )

  // Shrink to 2 rounds so the second is the double-points final.
  await call('POST', `${R}/host`, {
    host: hostToken,
    body: { action: 'settings', settings: { totalRounds: 2 } },
  })

  console.log('\nPlayers join (4 phones: Trey by profile, 3 guests)')
  const names = ['Trey', 'Mom', 'Dad', 'Aunt Sue']
  const p = {}
  for (const n of names) {
    const j = await call('POST', `${R}/join`, {
      body: n === 'Trey' ? { profile: 'Trey' } : { name: n },
    })
    p[n] = j.data
  }
  ok(p.Trey?.profile === 'Trey' && p.Trey.name === 'Trey', 'Trey claims the Trey profile')
  ok(p.Mom?.profile === null, 'guests join without a profile')
  ok(
    Object.values(p).every((x) => x?.playerToken),
    'all players received a token',
  )
  const dup = await call('POST', `${R}/join`, { body: { name: 'mom' } })
  ok(dup.status === 409, 'duplicate name rejected')
  const bad = await call('POST', `${R}/join`, { body: { name: '   ' } })
  ok(bad.status === 400, 'blank name rejected')
  const again = await call('POST', `${R}/join`, {
    body: { name: 'Anything' },
    player: p.Mom.playerToken,
  })
  ok(again.data?.playerId === p.Mom.playerId, 'reconnect with token returns the same player')
  const meState = await call('GET', `${R}/state`, { player: p.Dad.playerToken })
  ok(meState.data.me?.name === 'Dad', 'state recognizes a reconnecting phone')

  console.log('\nFamily profiles')
  ok(
    (await call('POST', `${R}/join`, { body: { profile: 'Trey' } })).status === 409,
    'second phone cannot claim an already-claimed profile',
  )
  ok(
    (await call('POST', `${R}/join`, { body: { name: 'trey' } })).status === 409,
    'guest cannot impersonate a profile by typing its name',
  )
  ok(
    (await call('POST', `${R}/join`, { body: { profile: 'Santa' } })).status === 400,
    'unknown profile rejected',
  )
  const treyAgain = await call('POST', `${R}/join`, {
    body: { profile: 'Ashley' },
    player: p.Trey.playerToken,
  })
  ok(
    treyAgain.data?.playerId === p.Trey.playerId && treyAgain.data?.profile === 'Trey',
    'reconnecting Trey keeps their profile (no second claim)',
  )
  const tvLobby = (await call('GET', `${R}/state`)).data
  ok(
    tvLobby.players.find((x) => x.name === 'Trey')?.profile === 'Trey',
    'public lobby state shows Trey’s profile',
  )
  ok(
    tvLobby.players.filter((x) => x.profile).every((x) => !('tokenHash' in x) && !('nameKey' in x)),
    'public player entries expose no secrets',
  )
  const hostLobby = (await call('GET', `${R}/host`, { host: hostToken })).data
  ok(
    hostLobby.me === null && hostLobby.players.some((x) => x.profile === 'Trey'),
    'host console is independent of Trey’s player seat',
  )
  // Remove the extra Ashley so the scoring below keeps four players; that frees the profile.
  const ash = (await call('POST', `${R}/join`, { body: { profile: 'Ashley' } })).data
  ok(ash?.profile === 'Ashley', 'Ashley claimed by a fresh phone')
  ok(
    (await call('POST', `${R}/join`, { body: { profile: 'Ashley' } })).status === 409,
    'claimed Ashley cannot be claimed again',
  )
  await hostDo(R, hostToken, { action: 'removePlayer', playerId: ash.playerId })
  const steve = (await call('POST', `${R}/join`, { body: { profile: 'Steve' } })).data
  ok(steve?.profile === 'Steve', 'a Fletcher can be claimed too')
  ok(
    (await call('POST', `${R}/join`, { body: { name: 'steve' } })).status === 409,
    'guest cannot impersonate a Fletcher either',
  )
  await hostDo(R, hostToken, { action: 'removePlayer', playerId: steve.playerId })
  ok(
    (await call('GET', `${R}/state`, { player: ash.playerToken })).data.tokenRejected === true,
    'removed player’s token is rejected',
  )
  const reclaim = await call('POST', `${R}/join`, { body: { profile: 'Ashley' } })
  ok(reclaim.status === 200, 'removing a player frees their profile')
  await hostDo(R, hostToken, { action: 'removePlayer', playerId: reclaim.data.playerId })

  console.log('\nRound 1')
  ok(
    (await call('POST', `${R}/host`, { host: hostToken, body: { action: 'start' } })).status ===
      200,
    'host starts the game',
  )
  let host = (await call('GET', `${R}/host`, { host: hostToken })).data
  const answer1 = host.host.answer
  ok(host.round.phase === 'bluff' && answer1, 'round 1 in bluff phase; host sees the answer')
  const tv = (await call('GET', `${R}/state`)).data
  ok(!containsAnswer(tv, answer1), 'TV/public state does not contain the answer during bluffing')

  // Trey: exact answer (auto-correct). Mom: equivalent answer (host approves). Dad, Sue: bluffs.
  await call('POST', `${R}/submit`, {
    player: p.Trey.playerToken,
    body: { text: answer1.toUpperCase() },
  })
  await call('POST', `${R}/submit`, {
    player: p.Mom.playerToken,
    body: { text: 'close enough answer' },
  })
  await call('POST', `${R}/submit`, {
    player: p.Dad.playerToken,
    body: { text: 'A reindeer dentist' },
  })
  const tooLong = await call('POST', `${R}/submit`, {
    player: p['Aunt Sue'].playerToken,
    body: { text: 'x'.repeat(500) },
  })
  ok(tooLong.status === 400, 'overlong answer rejected')
  ok(
    (await call('POST', `${R}/submit`, { body: { text: 'hi' } })).status === 401,
    'anonymous submit without token rejected',
  )
  await call('POST', `${R}/submit`, {
    player: p['Aunt Sue'].playerToken,
    body: { text: 'A sleigh bell polisher' },
  })

  host = (await call('GET', `${R}/host`, { host: hostToken })).data
  ok(host.round.phase === 'review', 'all answers in → review phase')
  const momSub = host.host.submissions.find((s) => s.playerName === 'Mom')
  const treySub = host.host.submissions.find((s) => s.playerName === 'Trey')
  ok(treySub?.isCorrect && treySub.autoMatch, 'exact answer auto-marked correct')
  ok(
    (
      await call('POST', `${R}/host`, {
        host: hostToken,
        body: { action: 'setCorrect', submissionId: momSub.id, isCorrect: true },
      })
    ).status === 200,
    'host approves an equivalent answer',
  )
  ok(
    (await hostDo(R, hostToken, { action: 'startVoting', round: 1 })).status === 409,
    'cannot start voting before the ballot is locked',
  )

  console.log('\nRound 1 · READ ANSWERS')
  ok(
    (await hostDo(R, hostToken, { action: 'lockBallot', round: 1 })).status === 200,
    'host locks + shuffles the ballot',
  )
  host = (await call('GET', `${R}/host`, { host: hostToken })).data
  let dadView = (await call('GET', `${R}/state`, { player: p.Dad.playerToken })).data
  const tvRead = (await call('GET', `${R}/state`)).data
  ok(
    host.round.phase === 'read' && tvRead.round.phase === 'read' && dadView.round.phase === 'read',
    'all devices are in the read phase',
  )
  ok(host.round.endsAt === null && tvRead.round.endsAt === null, 'read phase has no timer')
  ok(
    order(host.round.ballot) === order(tvRead.round.ballot) &&
      order(tvRead.round.ballot) === order(dadView.round.ballot),
    'host, TV and phone show the same ballot order (same letters)',
  )
  ok(
    !leaksTruth(tvRead) && !leaksTruth(dadView),
    'public read-phase state has no truth flag or authors',
  )
  ok(
    !containsAnswer({ ...tvRead, round: { ...tvRead.round, ballot: null } }, answer1),
    'nothing outside the ballot text reveals the truth during reading',
  )
  ok(
    Array.isArray(host.host.ballotKey) &&
      host.host.ballotKey.map((k) => k.id).join() === host.round.ballot.map((o) => o.id).join(),
    'host-only answer key matches the ballot order',
  )
  ok(dadView.me.canVote === false, 'phones are read-only during reading')
  ok(
    dadView.me.ownOptionIds.length === 1 &&
      dadView.round.ballot.some((o) => o.id === dadView.me.ownOptionIds[0]),
    'own answer stays on the ballot (not removed/relettered)',
  )
  const readOrder = order(dadView.round.ballot)
  ok(
    (
      await call('POST', `${R}/vote`, {
        player: p.Dad.playerToken,
        body: {
          optionId: dadView.round.ballot.find((o) => !dadView.me.ownOptionIds.includes(o.id)).id,
        },
      })
    ).status === 409,
    'votes are rejected before the host starts voting',
  )
  ok(
    (await hostDo(R, hostToken, { action: 'pause' })).status === 409,
    'no timer to pause while reading',
  )
  ok(
    (await hostDo(R, hostToken, { action: 'addTime', seconds: 15 })).status === 409,
    'no timer to extend while reading',
  )
  ok(
    (await hostDo(R, hostToken, { action: 'lockBallot', round: 1 })).status === 200,
    'repeated lock is a harmless no-op',
  )
  ok(
    (await hostDo(R, hostToken, { action: 'advance', from: 'review', round: 1 })).status === 200,
    'stale "advance from review" click is accepted as a no-op',
  )
  dadView = (await call('GET', `${R}/state`, { player: p.Dad.playerToken })).data
  ok(
    dadView.round.phase === 'read' && order(dadView.round.ballot) === readOrder,
    'still reading, order unchanged (no reshuffle, no skipped phase)',
  )
  ok(
    (
      await hostDo(R, hostToken, {
        action: 'setCorrect',
        submissionId: momSub.id,
        isCorrect: false,
      })
    ).status === 409,
    'approvals are final once the ballot is locked',
  )

  const tStart = Date.now()
  ok(
    (await hostDo(R, hostToken, { action: 'startVoting', round: 1 })).status === 200,
    'host starts voting',
  )
  dadView = (await call('GET', `${R}/state`, { player: p.Dad.playerToken })).data
  const left = new Date(dadView.round.endsAt).getTime() - new Date(dadView.serverNow).getTime()
  ok(
    left > 27_000 && left <= 30_000 + (Date.now() - tStart),
    `full 30s vote timer starts at Start Voting (${Math.round(left / 1000)}s left)`,
  )
  ok(order(dadView.round.ballot) === readOrder, 'start voting preserves the ballot order')
  ok(
    (await hostDo(R, hostToken, { action: 'startVoting', round: 1 })).status === 200,
    'repeated Start Voting is a no-op',
  )
  const again2 = (await call('GET', `${R}/state`)).data
  ok(
    again2.round.endsAt === dadView.round.endsAt,
    'repeated Start Voting does not restart the timer',
  )
  ok(
    dadView.round.phase === 'vote' && dadView.round.ballot.length === 3,
    'ballot has truth + 2 bluffs (correct answers excluded)',
  )
  ok(
    dadView.round.ballot.every((o) => Object.keys(o).sort().join() === 'id,text'),
    'ballot entries expose only opaque id + text',
  )
  ok(
    !containsAnswer({ ...dadView, round: { ...dadView.round, ballot: null } }, answer1),
    'nothing outside the ballot text reveals the truth',
  )
  const ballot = dadView.round.ballot
  const truthId = ballot.find((o) => o.text === answer1).id
  const dadOwn = dadView.me.ownOptionIds[0]
  const sueOptId = ballot.find((o) => o.text === 'A sleigh bell polisher').id

  ok(
    (await call('POST', `${R}/vote`, { player: p.Dad.playerToken, body: { optionId: dadOwn } }))
      .status === 400,
    'self-vote rejected',
  )
  ok(
    (await call('POST', `${R}/vote`, { player: p.Trey.playerToken, body: { optionId: sueOptId } }))
      .status === 409,
    'correct submitter cannot vote',
  )
  ok(
    (
      await call('POST', `${R}/vote`, {
        player: p.Dad.playerToken,
        body: { optionId: 'not-a-real-id' },
      })
    ).status === 400,
    'unknown option rejected',
  )
  ok(
    (await call('POST', `${R}/vote`, { player: p.Dad.playerToken, body: { optionId: sueOptId } }))
      .status === 200,
    'Dad votes for Sue’s bluff',
  )
  ok(
    (await call('POST', `${R}/vote`, { player: p.Dad.playerToken, body: { optionId: truthId } }))
      .status === 409,
    'second vote rejected',
  )
  // Sue votes for the truth → everyone eligible has voted → auto-reveal
  await call('POST', `${R}/vote`, {
    player: p['Aunt Sue'].playerToken,
    body: { optionId: truthId },
  })

  let st = (await call('GET', `${R}/state`)).data
  ok(st.round.phase === 'reveal', 'all votes in → reveal')
  ok(st.round.reveal.answer === answer1, 'answer revealed')
  ok(
    typeof st.round.reveal.startedAt === 'string' &&
      Math.abs(Date.parse(st.round.reveal.startedAt) - Date.parse(st.serverNow)) < 60_000,
    'reveal carries its start time for the staged TV reveal',
  )
  const score = (s, n) => s.players.find((x) => x.name === n).score
  ok(score(st, 'Trey') === 3, 'Trey +3 for exact correct answer')
  ok(score(st, 'Mom') === 3, 'Mom +3 for host-approved answer')
  ok(score(st, 'Aunt Sue') === 3, 'Sue +2 correct vote +1 for fooling Dad = 3')
  ok(score(st, 'Dad') === 0, 'Dad 0 (fooled, nobody picked his bluff)')
  const sueOpt = st.round.reveal.options.find((o) => o.text === 'A sleigh bell polisher')
  ok(
    sueOpt.authors.includes('Aunt Sue') && sueOpt.voters.includes('Dad'),
    'reveal shows authors and voters',
  )
  ok(
    st.round.reveal.correctTags.some((t) => t.name === 'Trey' && t.profile === 'Trey'),
    'reveal shows Trey’s profile next to “knew it”',
  )
  ok(
    st.round.reveal.awards.find((a) => a.name === 'Trey')?.profile === 'Trey',
    'round awards carry the profile',
  )

  // Re-trigger advance from reveal should start round 2, not rescore round 1
  await call('GET', `${R}/state`)
  st = (await call('GET', `${R}/state`)).data
  ok(
    score(st, 'Trey') === 3 && score(st, 'Aunt Sue') === 3,
    'repeated polling does not double-score',
  )

  console.log('\nRound 2 (double-points final)')
  await call('POST', `${R}/host`, { host: hostToken, body: { action: 'advance' } })
  ok(
    (await call('GET', `${R}/recap`)).status === 409,
    'the public recap is closed while a game is running',
  )
  const midGame = (await call('GET', `${R}/games`, { host: hostToken })).data
  ok(
    midGame.current?.rounds.map((r) => r.number).join() === '1',
    'answers leave out the round still being played',
  )
  host = (await call('GET', `${R}/host`, { host: hostToken })).data
  ok(
    host.round.number === 2 && host.round.isFinal && host.round.multiplier === 2,
    'final round is double points',
  )
  // Pause / resume
  ok(
    (await call('POST', `${R}/host`, { host: hostToken, body: { action: 'pause' } })).status ===
      200,
    'host pauses timer',
  )
  host = (await call('GET', `${R}/host`, { host: hostToken })).data
  ok(host.round.pausedRemainingMs > 0, 'paused remaining time stored')
  ok(
    (await call('POST', `${R}/host`, { host: hostToken, body: { action: 'resume' } })).status ===
      200,
    'host resumes timer',
  )

  await call('POST', `${R}/submit`, { player: p.Trey.playerToken, body: { text: 'Bluff T' } })
  await call('POST', `${R}/submit`, { player: p.Mom.playerToken, body: { text: 'bluff t!' } }) // same as Trey after normalization
  await call('POST', `${R}/submit`, { player: p.Dad.playerToken, body: { text: 'Bluff D' } })
  // Sue doesn't answer; host closes answers anyway
  await hostDo(R, hostToken, { action: 'advance', from: 'bluff', round: 2 })
  await hostDo(R, hostToken, { action: 'lockBallot', round: 2 })
  await hostDo(R, hostToken, { action: 'startVoting', round: 2 })
  const sueView = (await call('GET', `${R}/state`, { player: p['Aunt Sue'].playerToken })).data
  ok(sueView.round.ballot.length === 3, 'identical bluffs merged into one ballot entry')
  const tId = sueView.round.ballot.find((o) => o.text.toLowerCase().startsWith('bluff t')).id
  const dId = sueView.round.ballot.find((o) => o.text === 'Bluff D').id
  await call('POST', `${R}/vote`, { player: p['Aunt Sue'].playerToken, body: { optionId: tId } })
  await call('POST', `${R}/vote`, { player: p.Dad.playerToken, body: { optionId: tId } })
  await call('POST', `${R}/vote`, { player: p.Trey.playerToken, body: { optionId: dId } })
  // Mom votes on her own merged option → rejected; she votes Dad's
  ok(
    (await call('POST', `${R}/vote`, { player: p.Mom.playerToken, body: { optionId: tId } }))
      .status === 400,
    'co-author cannot vote for merged own answer',
  )
  await call('POST', `${R}/vote`, { player: p.Mom.playerToken, body: { optionId: dId } })
  st = (await call('GET', `${R}/state`)).data
  ok(st.round.phase === 'reveal', 'final round revealed')
  // Trey & Mom each fooled Sue + Dad: 2 × 1 × 2 = +4. Dad fooled Trey + Mom: +4.
  ok(score(st, 'Trey') === 7, 'Trey 3 + 4 (fooled 2, doubled) = 7')
  ok(score(st, 'Mom') === 7, 'Mom 3 + 4 = 7')
  ok(score(st, 'Dad') === 4, 'Dad 0 + 4 = 4')
  ok(score(st, 'Aunt Sue') === 3, 'Sue unchanged at 3')

  await call('POST', `${R}/host`, { host: hostToken, body: { action: 'advance' } })
  st = (await call('GET', `${R}/state`)).data
  ok(st.room.status === 'finished', 'game finished after final round')
  ok(
    st.players.find((x) => x.name === 'Trey')?.profile === 'Trey',
    'final results keep Trey’s profile',
  )
  const rot = (await hostDo(R, hostToken, { action: 'rejoinLink', playerId: p.Trey.playerId })).data
  const oldTok = (await call('GET', `${R}/state`, { player: p.Trey.playerToken })).data
  const newTok = (await call('GET', `${R}/state`, { player: rot.playerToken })).data
  ok(oldTok.tokenRejected === true && !oldTok.me, 'rejoin link revokes the old phone')
  ok(
    newTok.me?.id === p.Trey.playerId && newTok.me.profile === 'Trey',
    'new phone reconnects as Trey with the same profile',
  )

  console.log('\nSaved answers')
  const before = (await call('GET', `${R}/games`, { host: hostToken })).data
  const momR2 = before.current.rounds[1].answers.find((x) => x.name === 'Mom')
  ok(
    before.current.rounds.length === 2 &&
      momR2.text === 'bluff t!' &&
      momR2.vote.text === 'Bluff D' &&
      momR2.fooled
        .map((x) => x.name)
        .sort()
        .join() === 'Aunt Sue,Dad' &&
      momR2.points === 4,
    'every answer, vote and point is listed per player',
  )
  ok(
    before.current.players.every(
      (pl) =>
        pl.score ===
        before.current.rounds
          .flatMap((r) => r.answers)
          .filter((x) => x.playerId === pl.id)
          .reduce((sum, x) => sum + x.points, 0),
    ),
    'listed points add up to the final scores',
  )
  const recap = await call('GET', `${R}/recap`)
  ok(
    recap.status === 200 && isDeepStrictEqual(recap.data, before.current),
    'game over screens get every round without a host key',
  )
  await Promise.all([1, 2].map(() => hostDo(R, hostToken, { action: 'playAgain' })))
  const after = (await call('GET', `${R}/games`, { host: hostToken })).data
  ok(
    after.current === null &&
      after.saved.length === 1 &&
      isDeepStrictEqual(after.saved[0].record, before.current) &&
      after.saved[0].record.players.find((x) => x.name === 'Trey').score === 7,
    'Play again saves the finished game once, unchanged',
  )
  st = (await call('GET', `${R}/state`)).data
  ok(
    st.room.status === 'lobby' && st.players.every((x) => x.score === 0),
    'the new game starts from zero',
  )

  console.log('\nTimer expiry + concurrency')
  const c2 = (await call('POST', '/api/rooms', { body: { bluffSeconds: 15, voteSeconds: 10 } }))
    .data
  const R2 = `/api/room/${c2.code}`
  const a = (await call('POST', `${R2}/join`, { body: { name: 'Ann' } })).data
  const b = (await call('POST', `${R2}/join`, { body: { name: 'Bea' } })).data
  await Promise.all(
    [1, 2, 3].map(() =>
      call('POST', `${R2}/host`, { host: c2.hostToken, body: { action: 'start' } }),
    ),
  )
  const afterStart = (await call('GET', `${R2}/state`)).data
  ok(
    afterStart.room.currentRound === 1 &&
      afterStart.round?.number === 1 &&
      afterStart.round.phase === 'bluff',
    'concurrent start requests start exactly one round',
  )
  await call('POST', `${R2}/submit`, { player: a.playerToken, body: { text: 'Only Ann answered' } })
  console.log('  … waiting 16s for the answer timer to run out')
  await new Promise((r) => setTimeout(r, 16000))
  let s2 = (await call('GET', `${R2}/state`)).data
  ok(s2.round.phase === 'review', 'expired answer timer moves the round to review')
  ok(
    (await call('POST', `${R2}/submit`, { player: b.playerToken, body: { text: 'late' } }))
      .status === 409,
    'late answer rejected',
  )
  ok(
    (
      await call('POST', `${R2}/submit`, {
        player: a.playerToken,
        body: { text: 'Something newer', late: true },
      })
    ).data.late === 'kept',
    'typed draft never replaces an answer the player sent',
  )
  await hostDo(R2, c2.hostToken, { action: 'lockBallot' })
  s2 = (await call('GET', `${R2}/state`, { player: b.playerToken })).data
  const r2Order = order(s2.round.ballot)
  const annOpt0 = s2.round.ballot.find((o) => o.text === 'Only Ann answered').id
  console.log('  … reading for 13s — longer than the 10s vote timer — while devices keep polling')
  for (let i = 0; i < 9; i++) {
    await Promise.all([
      call('GET', `${R2}/state`),
      call('GET', `${R2}/state`, { player: b.playerToken }),
      call('GET', `${R2}/host`, { host: c2.hostToken }),
    ])
    await sleep(1450)
  }
  s2 = (await call('GET', `${R2}/state`, { player: b.playerToken })).data
  ok(
    s2.round.phase === 'read' && s2.round.endsAt === null,
    'read phase never auto-advances, even after > vote duration of polling',
  )
  ok(
    (await call('POST', `${R2}/vote`, { player: b.playerToken, body: { optionId: annOpt0 } }))
      .status === 409,
    'early vote still blocked after waiting',
  )
  // A "reconnecting" phone: fresh state fetch with a rejoin token for Ben
  const rj = (await hostDo(R2, c2.hostToken, { action: 'rejoinLink', playerId: b.playerId })).data
  b.playerToken = rj.playerToken
  s2 = (await call('GET', `${R2}/state`, { player: b.playerToken })).data
  ok(
    s2.round.phase === 'read' && order(s2.round.ballot) === r2Order,
    'reconnecting phone sees the same read-phase ballot',
  )
  await hostDo(R2, c2.hostToken, { action: 'startVoting' })
  s2 = (await call('GET', `${R2}/state`, { player: b.playerToken })).data
  const left2 = new Date(s2.round.endsAt).getTime() - new Date(s2.serverNow).getTime()
  ok(
    s2.round.phase === 'vote' && left2 > 8_000 && left2 <= 10_500,
    `vote timer is the full 10s after the long read (${Math.round(left2 / 1000)}s left)`,
  )
  ok(order(s2.round.ballot) === r2Order, 'order unchanged after start voting')
  const annOpt = s2.round.ballot.find((o) => o.text === 'Only Ann answered').id
  const burst = await Promise.all(
    [1, 2, 3, 4, 5].map(() =>
      call('POST', `${R2}/vote`, { player: b.playerToken, body: { optionId: annOpt } }),
    ),
  )
  const accepted = burst.filter((x) => x.status === 200).length
  ok(
    accepted === 1,
    `5 simultaneous votes from one phone never count twice (accepted: ${accepted})`,
  )
  const advances = await Promise.all([1, 2, 3].map(() => call('GET', `${R2}/state`)))
  ok(
    advances.every((x) => x.status === 200),
    'parallel polls during transitions succeed',
  )
  s2 = (await call('GET', `${R2}/state`)).data
  ok(s2.round.phase === 'vote' || s2.round.phase === 'reveal', 'round in vote/reveal')
  console.log('  … waiting 11s for the vote timer to run out')
  await new Promise((r) => setTimeout(r, 11000))
  await Promise.all([1, 2, 3, 4].map(() => call('GET', `${R2}/state`)))
  s2 = (await call('GET', `${R2}/state`)).data
  ok(s2.round.phase === 'reveal', 'expired vote timer reveals the round')
  const benVoted = s2.round.votedPlayerIds.includes(b.playerId) ? 1 : 0
  ok(
    benVoted === 1 && s2.players.find((x) => x.name === 'Ann').score === benVoted,
    `Ann scored exactly once per recorded vote (${benVoted}) despite parallel polls`,
  )

  console.log('\nProfile claim race')
  const c3 = (await call('POST', '/api/rooms', { body: {} })).data
  const R3 = `/api/room/${c3.code}`
  const race = await Promise.all(
    [1, 2, 3, 4, 5].map(() => call('POST', `${R3}/join`, { body: { profile: 'Ashley' } })),
  )
  const raceWins = race.filter((x) => x.status === 200)
  ok(
    raceWins.length === 1 && race.filter((x) => x.status === 409).length === 4,
    `5 phones racing for Ashley → exactly one claim (${raceWins.length} won, statuses ${race.map((x) => x.status).join(',')})`,
  )
  await sleep(200)
  const ashleys = (await call('GET', `${R3}/state`)).data.players.filter(
    (x) => x.profile === 'Ashley',
  )
  ok(ashleys.length === 1, `room never has two Ashleys (${ashleys.length})`)

  await staysInGame()
  await resubmitKeepsApproval()
  await typedDrafts()
  await fairness(false)
  await fairness(true)

  console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed')
  process.exit(failures ? 1 : 0)
}

/**
 * The host approves an answer while answers are still open. Sending the same answer again (a retry
 * or a re-confirm) must keep the approval; changing the answer must clear it.
 */
async function typedDrafts() {
  console.log('\nTyped but not sent when answers close')
  const c = (await call('POST', '/api/rooms', { body: { bluffSeconds: 60 } })).data
  const R = `/api/room/${c.code}`
  const cy = (await call('POST', `${R}/join`, { body: { name: 'Cy' } })).data
  await call('POST', `${R}/join`, { body: { name: 'Di' } })
  await hostDo(R, c.hostToken, { action: 'start' })
  const draft = (text) =>
    call('POST', `${R}/submit`, { player: cy.playerToken, body: { text, late: true } })
  const mine = async () =>
    (await call('GET', `${R}/state`, { player: cy.playerToken })).data.me.submission
  const early = await draft('Still writ')
  ok(early.data.late === 'early' && (await mine()) === null, 'draft waits while answers are open')
  await hostDo(R, c.hostToken, { action: 'advance', from: 'bluff' })
  const saved = await draft('A typed bluff')
  ok(
    saved.data.late === 'saved' && (await mine()) === 'A typed bluff',
    'draft is saved when the host closes answers',
  )
  await hostDo(R, c.hostToken, { action: 'lockBallot' })
  ok((await draft('Too late now')).status === 409, 'draft rejected once the ballot is locked')
}

async function resubmitKeepsApproval() {
  console.log('\nResubmitting after a host approval')
  const c = (await call('POST', '/api/rooms', { body: {} })).data
  const R = `/api/room/${c.code}`
  const p = {}
  for (const n of ['Annie', 'Bobby', 'Cally'])
    p[n] = (await call('POST', `${R}/join`, { body: { name: n } })).data
  await hostDo(R, c.hostToken, { action: 'start' })
  const s = (await call('GET', `${R}/state`)).data
  const movie = s.round.category === 'Mystery Movie Posters'
  const submit = (text) =>
    call('POST', `${R}/submit`, {
      player: p.Annie.playerToken,
      body: movie ? { title: 'Close Enough', text } : { text },
    })
  const annie = async () =>
    (await call('GET', `${R}/host`, { host: c.hostToken })).data.host.submissions.find(
      (x) => x.playerName === 'Annie',
    )
  // Bobby and Cally never answer, so the round stays open.
  await submit('Pretty much the right idea')
  const first = await annie()
  await hostDo(R, c.hostToken, { action: 'setCorrect', submissionId: first.id, isCorrect: true })
  const again = await submit('pretty much the RIGHT idea!')
  const kept = await annie()
  ok(again.status === 200 && kept.isCorrect, 'same answer resent → host approval kept')
  await submit('Something else entirely')
  const changed = await annie()
  ok(
    !changed.isCorrect && changed.text.includes('Something else'),
    'changed answer → approval cleared',
  )
}

/**
 * Nobody can be taken out of a game that is being played: not by the host, and not for leaving the
 * page. A player who comes back carries on with the same seat, votes and points.
 */
async function staysInGame() {
  console.log('\nPlayers stay in the game')
  const c = (await call('POST', '/api/rooms', { body: {} })).data
  const R = `/api/room/${c.code}`
  const p = {}
  for (const n of ['Annie', 'Bobby', 'Cally'])
    p[n] = (await call('POST', `${R}/join`, { body: { name: n } })).data
  await hostDo(R, c.hostToken, { action: 'start' })
  let s = (await call('GET', `${R}/state`)).data
  const movie = s.round.category === 'Mystery Movie Posters'
  for (const n of Object.keys(p)) {
    const text = `${n} made this up`
    await call('POST', `${R}/submit`, {
      player: p[n].playerToken,
      body: movie ? { title: `${n} film`, text } : { text },
    })
  }
  await hostDo(R, c.hostToken, { action: 'lockBallot', round: 1 })
  await hostDo(R, c.hostToken, { action: 'startVoting', round: 1 })
  s = (await call('GET', `${R}/state`, { player: p.Annie.playerToken })).data
  const bobby = s.round.ballot.find((o) => o.text.includes('Bobby'))
  await call('POST', `${R}/vote`, { player: p.Annie.playerToken, body: { optionId: bobby.id } })
  const rm = await hostDo(R, c.hostToken, { action: 'removePlayer', playerId: p.Bobby.playerId })
  ok(rm.status === 409, 'host cannot remove a player during a game')
  const left = await call('POST', `${R}/leave`, { player: p.Bobby.playerToken })
  ok(left.status === 404, `there is no way to sign a player out (${left.status})`)
  for (const n of ['Bobby', 'Cally']) {
    s = (await call('GET', `${R}/state`, { player: p[n].playerToken })).data
    ok(s.me?.name === n, `${n} is still in the game`)
    const pick = s.round.ballot.find((o) => !s.me.ownOptionIds.includes(o.id))
    const vote = await call('POST', `${R}/vote`, {
      player: p[n].playerToken,
      body: { optionId: pick.id },
    })
    ok(vote.status === 200, `${n}’s vote is accepted (${vote.status})`)
  }
  const after = (await call('GET', `${R}/state`)).data
  ok(after.round.phase === 'reveal' && after.players.length === 3, 'all three reach the reveal')
  await hostDo(R, c.hostToken, { action: 'endGame' })
  const late = await hostDo(R, c.hostToken, { action: 'removePlayer', playerId: p.Bobby.playerId })
  ok(late.status === 200, 'host can remove a player once the game is over')
  ok((await call('GET', `${R}/recap`)).status === 200, 'the recap still opens afterwards')
}

/**
 * Play many full rounds and record where the truth lands on the locked ballot. Also checks that
 * every device sees one order, that it never changes between read → vote → reveal, privacy, and
 * that the score ledger equals the sum of the per-round awards.
 */
async function fairness(demo) {
  console.log(
    `\nBallot fairness · ${demo ? 'demo room (3 elf bots + 1 phone)' : 'real room (3 phones)'} · 2 games × 15 rounds`,
  )
  const counts = {}
  let rounds = 0
  let devicesAgree = true
  let stable = true
  let privacy = true
  let blocked = true
  let botsWaited = true
  let scoresMatch = true
  for (let g = 0; g < 2; g++) {
    const c = (
      await call('POST', '/api/rooms', { body: { demo, bluffSeconds: 120, voteSeconds: 60 } })
    ).data
    const R = `/api/room/${c.code}`
    await hostDo(R, c.hostToken, { action: 'settings', settings: { totalRounds: 15 } })
    const names = demo ? ['Trey'] : ['Pat', 'Lee', 'Kim']
    const ps = []
    for (const n of names)
      ps.push(
        (
          await call('POST', `${R}/join`, {
            body: n === 'Trey' ? { profile: 'Trey' } : { name: n },
          })
        ).data,
      )
    await hostDo(R, c.hostToken, { action: 'start' })
    const awardTotals = {}
    for (let r = 1; r <= 15; r++) {
      for (const [i, pl] of ps.entries()) {
        await call('POST', `${R}/submit`, {
          player: pl.playerToken,
          body: { title: `Film ${i}`, text: `Bluff ${i} for round ${r}` },
        })
      }
      let h = (await call('GET', `${R}/host`, { host: c.hostToken })).data
      if (h.round.phase === 'bluff')
        await hostDo(R, c.hostToken, { action: 'advance', from: 'bluff', round: r })
      await hostDo(R, c.hostToken, { action: 'lockBallot', round: r })
      h = (await call('GET', `${R}/host`, { host: c.hostToken })).data
      const tv = (await call('GET', `${R}/state`)).data
      const ph = (await call('GET', `${R}/state`, { player: ps[0].playerToken })).data
      const o = order(h.round.ballot)
      if (!(o === order(tv.round.ballot) && o === order(ph.round.ballot))) devicesAgree = false
      if (leaksTruth(tv) || leaksTruth(ph)) privacy = false
      if (demo && tv.round.votedPlayerIds.length) botsWaited = false
      const pos = h.host.ballotKey.findIndex((k) => k.isTruth)
      const key = `${String.fromCharCode(65 + pos)} of ${h.round.ballot.length}`
      counts[key] = (counts[key] ?? 0) + 1
      rounds++
      const target = ph.round.ballot.find((x) => !ph.me.ownOptionIds.includes(x.id))
      if (
        (
          await call('POST', `${R}/vote`, {
            player: ps[0].playerToken,
            body: { optionId: target.id },
          })
        ).status !== 409
      )
        blocked = false
      await hostDo(R, c.hostToken, { action: 'startVoting', round: r })
      for (const pl of ps) {
        const v = (await call('GET', `${R}/state`, { player: pl.playerToken })).data
        if (order(v.round.ballot) !== o) stable = false
        if (v.round.phase !== 'vote') continue
        const choices = v.round.ballot.filter((x) => !v.me.ownOptionIds.includes(x.id))
        await call('POST', `${R}/vote`, {
          player: pl.playerToken,
          body: { optionId: choices[r % choices.length].id },
        })
      }
      let st = (await call('GET', `${R}/state`)).data
      if (st.round.phase !== 'reveal') {
        await hostDo(R, c.hostToken, { action: 'advance', from: 'vote', round: r })
        st = (await call('GET', `${R}/state`)).data
      }
      if (
        st.round.reveal.options.map((x) => x.id).join() !== h.round.ballot.map((x) => x.id).join()
      )
        stable = false
      for (const a of st.round.reveal.awards)
        awardTotals[a.playerId] = (awardTotals[a.playerId] ?? 0) + a.points
      await hostDo(R, c.hostToken, { action: 'advance', from: 'reveal', round: r })
    }
    const fin = (await call('GET', `${R}/state`)).data
    if (fin.room.status !== 'finished') scoresMatch = false
    for (const pl of fin.players) if ((awardTotals[pl.id] ?? 0) !== pl.score) scoresMatch = false
  }
  console.log('    truth position counts:', JSON.stringify(counts))
  const firstSlot = Object.entries(counts)
    .filter(([k]) => k.startsWith('A '))
    .reduce((s, [, n]) => s + n, 0)
  const slotsUsed = new Set(Object.keys(counts).map((k) => k[0])).size
  ok(rounds === 30, `played ${rounds} rounds`)
  ok(
    firstSlot <= 16,
    `truth is not systematically first (A in ${firstSlot}/${rounds}, expected ≈${Math.round(rounds / (demo ? 5 : 4))})`,
  )
  ok(slotsUsed >= 3, `truth landed in ${slotsUsed} different letter slots`)
  ok(devicesAgree, 'host, TV and phone ballots identical every round')
  ok(stable, 'order identical across read → vote → reveal every round')
  ok(privacy, 'public state never exposed truth/authors before reveal')
  ok(blocked, 'early votes rejected in every read phase')
  if (demo) ok(botsWaited, 'demo bots never vote before Start Voting')
  ok(scoresMatch, 'final scores equal the sum of per-round awards')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
