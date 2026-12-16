import assert from 'node:assert/strict'
const base = process.argv[2]
async function check(mode) {
  const response = await fetch(base + '/api/rooms', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ demo: true }),
  })
  assert.equal(
    response.status,
    200,
    await response
      .clone()
      .text()
      .then((t) => (response.ok ? '' : t.slice(0, 120))),
  )
  const { code, hostToken } = await response.json()
  async function request(path, body, status = 200) {
    const r = await fetch(base + '/api/room/' + code + '/' + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        'content-type': 'application/json',
        ...(path === 'state' ? {} : { 'x-host-token': hostToken }),
      },
      body: JSON.stringify(body),
    })
    const data = await r.json()
    assert.equal(r.status, status, mode + ' ' + path + ' ' + body?.action + ' ' + data.error)
    return data
  }
  const act = (body, status) => request('host', body, status)
  const [a, b] = (await request('bank')).filter((q) => q.category !== 'Mystery Movie Posters')
  await act({ action: 'settings', settings: { totalRounds: mode === 'selected' ? 5 : 2 } })
  const plan = { action: 'plan', mode, queue: [], favorites: [a.id], next: null, revision: 0 }
  if (mode === 'selected') {
    await act({ ...plan, queue: [a.id, a.id] }, 400)
    await act({ ...plan, queue: [a.id, b.id] })
    plan.revision++
    plan.queue = [b.id, a.id]
  }
  if (mode === 'choice') {
    await act(plan)
    await act({ action: 'start' }, 409)
    plan.revision++
    plan.next = b.id
  }
  await act(plan)
  await act(plan, 409)
  const h = await request('host')
  assert.equal(h.room.totalRounds, 2)
  assert.deepEqual(h.host.plan.favorites, [a.id])
  assert(!JSON.stringify(await request('state')).includes(a.id))
  await act({ action: 'start' })
  for (const round of [1, 2]) {
    let state = await request('state')
    if (mode !== 'random') assert.equal(state.round.prompt, round === 1 ? b.prompt : a.prompt)
    for (const from of ['bluff', 'review', 'read', 'vote']) {
      if (state.round.phase === from) await act({ action: 'advance', round, from })
      state = await request('state')
    }
    assert.equal(state.round.phase, 'reveal')
    const advance = { action: 'advance', round, from: 'reveal' }
    if (round === 1 && mode === 'choice') {
      await act(advance, 409)
      const pick = { ...(await request('host')).host.plan, action: 'plan' }
      await act({ ...pick, next: b.id }, 409)
      await act({ ...pick, next: a.id })
    }
    await act(advance)
  }
  assert.equal((await request('state')).room.status, 'finished')
  console.log(mode, 'passed')
}
await Promise.all(['selected', 'choice', 'random'].map(check))
