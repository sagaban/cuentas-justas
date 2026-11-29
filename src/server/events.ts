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

const restoreSchema = z.object({
  id: eventId,
  version: z.number().int().min(1).optional(),
  name: z.string().trim().min(1).max(60),
  currency: z.enum(CURRENCIES),
  createdAt: z.number().int(),
  date: eventDate.optional(),
  place: eventPlace.optional(),
  rounding: z.number().optional(),
  members: z.array(z.object({ id: z.string(), name: z.string(), groupId: z.string().nullable(), weight: z.number() })),
  groups: z.array(z.object({ id: z.string(), name: z.string() })),
  expenses: z.array(
    z.object({
      id: z.string(),
      description: z.string(),
      amount: z.number().int(),
      paidBy: z.string(),
      splitAmong: z.array(z.string()),
      createdAt: z.number().int(),
    }),
  ),
  payments: z.array(
    z.object({ id: z.string(), from: z.string(), to: z.string(), amount: z.number().int(), createdAt: z.number().int() }),
  ),
  items: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        assignee: z.string().nullable(),
        done: z.boolean(),
        createdAt: z.number().int(),
      }),
    )
    .optional(),
})

/**
 * Restores an event from a backup, keeping its id so existing links keep working. Never
 * overwrites: fails if the id is already taken.
 */
export const restoreEvent = createServerFn({ method: 'POST' })
  .validator(restoreSchema)
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string }> => {
    if (await loadEvent(data.id)) return { ok: false, error: 'Ya existe un evento con ese id' }
    // Re-validate references by replaying through the regular op rules on an empty doc.
    let doc: EventDoc = {
      id: data.id,
      name: data.name,
      currency: data.currency,
      createdAt: data.createdAt,
      date: data.date ?? null,
      place: data.place ?? null,
      version: 1,
      members: [],
      groups: [],
      expenses: [],
      payments: [],
      items: [],
    }
    try {
      for (const m of data.members)
        doc = applyOp(doc, { type: 'addMember', member: { id: m.id, name: m.name, groupId: null, weight: m.weight } })
      for (const g of data.groups) {
        const memberIds = data.members.filter((m) => m.groupId === g.id).map((m) => m.id)
        if (memberIds.length) doc = applyOp(doc, { type: 'setGroup', memberIds, groupId: g.id, newGroup: g })
      }
      for (const e of data.expenses) {
        const { createdAt, ...expense } = e
        doc = applyOp(doc, { type: 'upsertExpense', expense }, createdAt)
      }
      for (const p of data.payments) {
        const { createdAt, ...payment } = p
        doc = applyOp(doc, { type: 'addPayment', payment }, createdAt)
      }
      for (const i of data.items ?? []) {
        doc = applyOp(doc, { type: 'addItem', item: { id: i.id, name: i.name, assignee: i.assignee } }, i.createdAt)
        if (i.done) doc = applyOp(doc, { type: 'updateItem', id: i.id, name: i.name, assignee: i.assignee, done: true })
      }
      if (data.rounding) doc = applyOp(doc, { type: 'setRounding', step: data.rounding })
    } catch (err) {
      if (err instanceof OpError) return { ok: false, error: err.message }
      throw err
    }
    // Keep the version moving forward so open tabs holding the old copy pick up the restore.
    await insertEvent({ ...doc, version: (data.version ?? 0) + 1 })
    return { ok: true }
  })
