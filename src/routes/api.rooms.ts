import { createFileRoute } from '@tanstack/react-router'
import { createRoom, createRoomSchema, parse } from '@/server/game'
import { handle, readJson } from '@/server/security'

// POST /api/rooms — create a room. Returns the code and the secret host token (shown once).
export const Route = createFileRoute('/api/rooms')({
  server: {
    handlers: {
      POST: ({ request }) =>
        handle(async () => createRoom(parse(createRoomSchema, await readJson(request)))),
    },
  },
})
