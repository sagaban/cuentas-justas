import { createFileRoute } from '@tanstack/react-router'
import { storageInfo } from '@/server/db.server'

/** Reports which storage this deployment uses (never the token). */
export const Route = createFileRoute('/api/health')({
  server: {
    handlers: {
      GET: async () => {
        try {
          return Response.json({ ok: true, ...(await storageInfo()) })
        } catch (err) {
          return Response.json({ ok: false, error: (err as Error).message }, { status: 500 })
        }
      },
    },
  },
})
