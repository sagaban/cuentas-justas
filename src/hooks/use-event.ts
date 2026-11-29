import { useCallback, useEffect, useRef, useState } from 'react'
import { local } from '@/lib/local'
import type { Op } from '@/lib/ops'
import type { EventDoc } from '@/lib/types'
import { applyEventOp, getEvent } from '@/server/events'

const POLL_MS = 4000

type Status = 'loading' | 'ready' | 'not-found'

/**
 * Loads an event and keeps it in sync by polling a cheap version check while the tab is visible.
 * The last known copy is cached locally so the event still opens offline.
 */
export function useEvent(eventId: string) {
  const [event, setEvent] = useState<EventDoc | null>(() => local.getCachedEvent(eventId))
  const [status, setStatus] = useState<Status>(() => (event ? 'ready' : 'loading'))
  const [offline, setOffline] = useState(false)
  const versionRef = useRef<number | undefined>(event?.version)

  /**
   * `fromOp`: responses to our own concurrent edits can arrive out of order, so an older one is
   * ignored. A fetch always wins: the server is the source of truth (e.g. after a restore the
   * version can legitimately go down).
   */
  const accept = useCallback((doc: EventDoc, fromOp = false) => {
    if (fromOp && versionRef.current !== undefined && doc.version < versionRef.current) return
    versionRef.current = doc.version
    setEvent(doc)
    setStatus('ready')
    local.setCachedEvent(doc)
    local.touchRecent(doc)
  }, [])

  const refresh = useCallback(async () => {
    try {
      const res = await getEvent({ data: { id: eventId, since: versionRef.current } })
      setOffline(false)
      if (res.unchanged) return
      if (res.event) accept(res.event)
      else {
        // Deleted (or never existed): forget the cached copy so it stops showing up.
        local.removeRecent(eventId)
        setStatus('not-found')
      }
    } catch {
      setOffline(true)
    }
  }, [eventId, accept])

  useEffect(() => {
    refresh()
    const tick = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    const timer = setInterval(tick, POLL_MS)
    document.addEventListener('visibilitychange', tick)
    window.addEventListener('online', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
      window.removeEventListener('online', tick)
    }
  }, [refresh])

  /** Sends an operation to the server. Rejects with a user-facing message on failure. */
  const apply = useCallback(
    async (op: Op) => {
      let res: Awaited<ReturnType<typeof applyEventOp>>
      try {
        res = await applyEventOp({ data: { id: eventId, op } })
      } catch {
        setOffline(true)
        throw new Error('Sin conexión. Probá de nuevo en un momento.')
      }
      setOffline(false)
      if (res.event) accept(res.event, true)
      if (res.error) throw new Error(res.error)
    },
    [eventId, accept],
  )

  return { event, status, offline, apply, refresh }
}

export function useMe(eventId: string, event: EventDoc | null) {
  const [me, setMeState] = useState<string | null>(() => local.getMe(eventId))
  const setMe = useCallback(
    (id: string | null) => {
      local.setMe(eventId, id)
      setMeState(id)
    },
    [eventId],
  )
  // If "me" was removed from the event, forget it.
  const valid = me && event?.members.some((m) => m.id === me) ? me : null
  return [event ? valid : me, setMe] as const
}
