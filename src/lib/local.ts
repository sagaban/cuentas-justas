import type { EventDoc } from './types'

/** localStorage wrappers that never throw (private mode, blocked storage, SSR shell). */
function read<T>(key: string): T | null {
  try {
    const raw = globalThis.localStorage?.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function write(key: string, value: unknown): void {
  try {
    if (value === null) globalThis.localStorage?.removeItem(key)
    else globalThis.localStorage?.setItem(key, JSON.stringify(value))
  } catch {
    // ignore
  }
}

export interface RecentEvent {
  id: string
  name: string
  date?: string | null
  place?: string | null
  visitedAt: number
}

export const local = {
  getMe: (eventId: string) => read<string>(`cj:me:${eventId}`),
  setMe: (eventId: string, memberId: string | null) => write(`cj:me:${eventId}`, memberId),

  getCachedEvent: (eventId: string) => read<EventDoc>(`cj:event:${eventId}`),
  setCachedEvent: (doc: EventDoc) => write(`cj:event:${doc.id}`, doc),

  getRecent: () => read<RecentEvent[]>('cj:recent') ?? [],
  touchRecent: (doc: Pick<EventDoc, 'id' | 'name' | 'date' | 'place'>) => {
    const list = (read<RecentEvent[]>('cj:recent') ?? []).filter((e) => e.id !== doc.id)
    list.unshift({ id: doc.id, name: doc.name, date: doc.date, place: doc.place, visitedAt: Date.now() })
    write('cj:recent', list.slice(0, 20))
  },
  removeRecent: (id: string) => {
    write(
      'cj:recent',
      (read<RecentEvent[]>('cj:recent') ?? []).filter((e) => e.id !== id),
    )
    write(`cj:event:${id}`, null)
    write(`cj:me:${id}`, null)
  },
}
