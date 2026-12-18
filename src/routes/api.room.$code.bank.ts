import { createFileRoute } from '@tanstack/react-router'
import {
  createBankItem,
  deleteBankItem,
  importBank,
  listBank,
  updateBankItem,
  verifyAll,
} from '@/server/game'
import { HttpError, handle, readJson } from '@/server/security'

// Host-only question bank. Every method checks the host token.
//   GET    /api/room/:code/bank            list
//   POST   /api/room/:code/bank            create
//   POST   /api/room/:code/bank?import=1   { questions: [...] } add or update from an export file
//   PUT    /api/room/:code/bank?id=<uuid>  update
//   DELETE /api/room/:code/bank?id=<uuid>  delete
//   PATCH  /api/room/:code/bank            { verifyIds: [...] } mark verified
const token = (r: Request) => r.headers.get('x-host-token')
const idParam = (r: Request) => {
  const id = new URL(r.url).searchParams.get('id')
  if (!id) throw new HttpError(400, 'Missing question id')
  return id
}

export const Route = createFileRoute('/api/room/$code/bank')({
  server: {
    handlers: {
      GET: ({ request, params }) => handle(() => listBank(params.code, token(request))),
      POST: ({ request, params }) =>
        handle(async () =>
          new URL(request.url).searchParams.has('import')
            ? importBank(params.code, token(request), await readJson(request, 256_000))
            : createBankItem(params.code, token(request), await readJson(request)),
        ),
      PUT: ({ request, params }) =>
        handle(async () =>
          updateBankItem(params.code, token(request), idParam(request), await readJson(request)),
        ),
      DELETE: ({ request, params }) =>
        handle(() => deleteBankItem(params.code, token(request), idParam(request))),
      PATCH: ({ request, params }) =>
        handle(async () => {
          const body = (await readJson(request)) as { verifyIds?: unknown }
          return verifyAll(params.code, token(request), (body?.verifyIds ?? []) as string[])
        }),
    },
  },
})
