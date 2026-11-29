import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { randomId } from '@/lib/id'
import { applyOp, eventDate, eventPlace, OpError, opSchema } from '@/lib/ops'
import { CURRENCIES, type EventDoc } from '@/lib/types'
import { deleteEvent as deleteEventRow, insertEvent, loadEvent, loadVersion, updateEvent } from './db.server'

const eventId = z.string().regex(/^[A-Za-z0-9]{8,32}$/)

export const createEvent = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      name: z.string().trim().min(1).max(60),
      currency: z.enum(CURRENCIES),
      date: eventDate.optional(),
      place: eventPlace.optional(),
    }),
  )
  .handler(async ({ data }) => {
    const doc: EventDoc = {
      id: randomId(12),
      name: data.name,
      currency: data.currency,
      date: data.date ?? null,
      place: data.place || null,
      createdAt: Date.now(),
      version: 1,
      members: [],
      groups: [],
      expenses: [],
      payments: [],
      items: [],
    }
    await insertEvent(doc)
    return doc
  })

/**
 * Returns the event, or `{ unchanged: true }` when the caller already has `since` — keeps
 * polling cheap.
 */
export const getEvent = createServerFn({ method: 'GET' })
  .validator(z.object({ id: eventId, since: z.number().int().optional() }))
  .handler(async ({ data }): Promise<{ event: EventDoc | null; unchanged?: boolean }> => {
    if (data.since !== undefined && (await loadVersion(data.id)) === data.since) {
      return { event: null, unchanged: true }
    }
    return { event: await loadEvent(data.id) }
  })

export const applyEventOp = createServerFn({ method: 'POST' })
  .validator(z.object({ id: eventId, op: opSchema }))
  .handler(async ({ data }): Promise<{ event: EventDoc | null; error?: string }> => {
    try {
      const event = await updateEvent(data.id, (doc) => applyOp(doc, data.op))
      return event ? { event } : { event: null, error: 'El evento no existe' }
    } catch (err) {
      if (err instanceof OpError) return { event: await loadEvent(data.id), error: err.message }
      throw err
    }
  })

/** Permanently deletes an event for everyone. Anyone with the link can do it, like any other edit. */
export const deleteEvent = createServerFn({ method: 'POST' })
  .validator(z.object({ id: eventId }))
  .handler(async ({ data }) => ({ deleted: await deleteEventRow(data.id) }))
