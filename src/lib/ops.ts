import { z } from 'zod'
import { type EventDoc, ROUNDING_STEPS } from './types'

const id = z.string().regex(/^[A-Za-z0-9_-]{6,32}$/)
const name = z.string().trim().min(1).max(60)
const cents = z.number().int().positive().max(100_000_000_000)
const weight = z.number().min(0).max(10)

export const LIMITS = { members: 200, groups: 100, expenses: 2000, payments: 2000, items: 500 }

export const eventDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable()
export const eventPlace = z.string().trim().max(80).nullable()
const itemName = z.string().trim().min(1).max(80)

export const opSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('renameEvent'), name }),
  z.object({ type: z.literal('updateEventInfo'), name, date: eventDate, place: eventPlace }),
  z.object({ type: z.literal('addItem'), item: z.object({ id, name: itemName, assignee: id.nullable() }) }),
  z.object({
    type: z.literal('updateItem'),
    id,
    name: itemName,
    assignee: id.nullable(),
    done: z.boolean(),
  }),
  z.object({ type: z.literal('removeItem'), id }),
  z.object({
    type: z.literal('setRounding'),
    step: z.number().refine((n) => (ROUNDING_STEPS as readonly number[]).includes(n)),
  }),
  z.object({
    type: z.literal('addMember'),
    member: z.object({ id, name, groupId: id.nullable(), weight }),
    /** Optionally create the member's family group in the same atomic op. */
    newGroup: z.object({ id, name }).optional(),
  }),
  /** Several people at once (e.g. a pasted list), all or nothing. */
  z.object({
    type: z.literal('addMembers'),
    members: z.array(z.object({ id, name })).min(1).max(100),
  }),
  z.object({
    type: z.literal('updateMember'),
    id,
    name,
    groupId: id.nullable(),
    weight,
    newGroup: z.object({ id, name }).optional(),
  }),
  z.object({ type: z.literal('removeMember'), id }),
  /** Moves several people into a family group (existing or new), or out of any group with `groupId: null`. */
  z.object({
    type: z.literal('setGroup'),
    memberIds: z.array(id).min(1).max(LIMITS.members),
    groupId: id.nullable(),
    newGroup: z.object({ id, name }).optional(),
  }),
  z.object({ type: z.literal('renameGroup'), id, name }),
  z.object({ type: z.literal('removeGroup'), id }),
  z.object({
    type: z.literal('upsertExpense'),
    expense: z.object({
      id,
      description: z.string().trim().min(1).max(80),
      amount: cents,
      paidBy: id,
      splitAmong: z.array(id).max(LIMITS.members),
    }),
  }),
  z.object({ type: z.literal('removeExpense'), id }),
  z.object({ type: z.literal('addPayment'), payment: z.object({ id, from: id, to: id, amount: cents }) }),
  z.object({ type: z.literal('removePayment'), id }),
])

export type Op = z.infer<typeof opSchema>

export class OpError extends Error {}

function fail(message: string): never {
  throw new OpError(message)
}

/** Applies an operation, returning a new document. Throws OpError when the op is invalid. */
export function applyOp(doc: EventDoc, op: Op, now = Date.now()): EventDoc {
  const d = structuredClone(doc) as EventDoc & { items: NonNullable<EventDoc['items']> }
  d.items ??= []
  const memberIds = new Set(d.members.map((m) => m.id))
  const groupExists = (gid: string | null) => gid === null || d.groups.some((g) => g.id === gid)

  const addGroupIfNew = (g?: { id: string; name: string }) => {
    if (!g) return
    if (d.groups.some((x) => x.id === g.id)) fail('El grupo ya existe')
    if (d.groups.length >= LIMITS.groups) fail('Demasiados grupos')
    d.groups.push({ id: g.id, name: g.name })
  }

  switch (op.type) {
    case 'renameEvent':
      d.name = op.name
      break

    case 'updateEventInfo':
      d.name = op.name
      d.date = op.date
      d.place = op.place || null
      break

    case 'addItem': {
      if (op.item.assignee && !memberIds.has(op.item.assignee)) fail('Persona inexistente')
      if (d.items.some((x) => x.id === op.item.id)) break // idempotent retry
      if (d.items.length >= LIMITS.items) fail('Demasiadas cosas en la lista')
      d.items.push({ ...op.item, done: false, createdAt: now })
      break
    }

    case 'updateItem': {
      const item = d.items.find((x) => x.id === op.id) ?? fail('Ya no está en la lista')
      if (op.assignee && !memberIds.has(op.assignee)) fail('Persona inexistente')
      item.name = op.name
      item.assignee = op.assignee
      item.done = op.done
      break
    }

    case 'removeItem':
      d.items = d.items.filter((x) => x.id !== op.id)
      break

    case 'setRounding':
      d.rounding = op.step
      break

    case 'addMember': {
      if (memberIds.has(op.member.id)) fail('La persona ya existe')
      if (d.members.length >= LIMITS.members) fail('Demasiadas personas')
      addGroupIfNew(op.newGroup)
      if (!groupExists(op.member.groupId)) fail('Grupo inexistente')
      d.members.push({ ...op.member })
      break
    }

    case 'addMembers': {
      if (d.members.length + op.members.length > LIMITS.members) fail('Demasiadas personas')
      for (const m of op.members) {
        if (memberIds.has(m.id)) fail('La persona ya existe')
        memberIds.add(m.id)
        d.members.push({ id: m.id, name: m.name, groupId: null, weight: 1 })
      }
      break
    }

    case 'updateMember': {
      const m = d.members.find((x) => x.id === op.id) ?? fail('Persona inexistente')
      addGroupIfNew(op.newGroup)
      if (!groupExists(op.groupId)) fail('Grupo inexistente')
      m.name = op.name
      m.groupId = op.groupId
      m.weight = op.weight
      break
    }

    case 'removeMember': {
      const used =
        d.expenses.some((e) => e.paidBy === op.id || e.splitAmong.includes(op.id)) ||
        d.payments.some((p) => p.from === op.id || p.to === op.id)
      if (used) fail('No se puede quitar: tiene gastos o pagos asociados')
      d.members = d.members.filter((m) => m.id !== op.id)
      for (const item of d.items) if (item.assignee === op.id) item.assignee = null
      break
    }

    case 'setGroup': {
      addGroupIfNew(op.newGroup)
      if (!groupExists(op.groupId)) fail('Grupo inexistente')
      const ids = new Set(op.memberIds)
      if ([...ids].some((x) => !memberIds.has(x))) fail('Persona inexistente')
      for (const m of d.members) if (ids.has(m.id)) m.groupId = op.groupId
      break
    }

    case 'renameGroup': {
      const g = d.groups.find((x) => x.id === op.id) ?? fail('Grupo inexistente')
      g.name = op.name
      break
    }

    case 'removeGroup':
      // Members become individuals again.
      d.groups = d.groups.filter((g) => g.id !== op.id)
      for (const m of d.members) if (m.groupId === op.id) m.groupId = null
      break

    case 'upsertExpense': {
      const e = op.expense
      if (!memberIds.has(e.paidBy)) fail('Quien pagó no existe')
      const split = [...new Set(e.splitAmong)]
      if (split.some((x) => !memberIds.has(x))) fail('Participante inexistente')
      const existing = d.expenses.find((x) => x.id === e.id)
      if (existing) {
        Object.assign(existing, { ...e, splitAmong: split })
      } else {
        if (d.expenses.length >= LIMITS.expenses) fail('Demasiados gastos')
        d.expenses.push({ ...e, splitAmong: split, createdAt: now })
      }
      break
    }

    case 'removeExpense':
      d.expenses = d.expenses.filter((e) => e.id !== op.id)
      break

    case 'addPayment': {
      const p = op.payment
      if (!memberIds.has(p.from) || !memberIds.has(p.to)) fail('Persona inexistente')
      if (p.from === p.to) fail('Pago inválido')
      if (d.payments.some((x) => x.id === p.id)) break // idempotent retry
      if (d.payments.length >= LIMITS.payments) fail('Demasiados pagos')
      d.payments.push({ ...p, createdAt: now })
      break
    }

    case 'removePayment':
      d.payments = d.payments.filter((p) => p.id !== op.id)
      break
  }

  // Families only exist while they have members.
  d.groups = d.groups.filter((g) => d.members.some((m) => m.groupId === g.id))
  d.version = doc.version + 1
  return d
}
