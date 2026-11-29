import type { EventDoc, Member } from './types'

/** A settlement unit is either a family group or an individual without a group. */
export interface Unit {
  id: string
  name: string
  isGroup: boolean
  memberIds: string[]
  /** Total paid for expenses by the unit's members. */
  paid: number
  /** Total share of expenses consumed by the unit's members. */
  consumed: number
  /** Net position after recorded payments. Positive = should receive, negative = owes. */
  balance: number
}

export interface Transfer {
  from: string
  to: string
  amount: number
}

export function unitIdOf(m: Member): string {
  return m.groupId ? `g:${m.groupId}` : `m:${m.id}`
}

/**
 * Splits `total` cents among participants proportionally to their weights using the
 * largest-remainder method, so shares always add up exactly to `total`.
 */
export function splitCents(total: number, participants: Member[]): Map<string, number> {
  const result = new Map<string, number>()
  if (participants.length === 0) return result
  let weights = participants.map((p) => Math.max(0, p.weight))
  let totalWeight = weights.reduce((a, b) => a + b, 0)
  if (totalWeight === 0) {
    weights = participants.map(() => 1)
    totalWeight = participants.length
  }
  const raw = weights.map((w) => (total * w) / totalWeight)
  const floors = raw.map(Math.floor)
  let remainder = total - floors.reduce((a, b) => a + b, 0)
  const order = raw
    .map((r, i) => ({ i, frac: r - floors[i] }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i)
  for (const { i } of order) {
    if (remainder <= 0) break
    floors[i] += 1
    remainder -= 1
  }
  participants.forEach((p, i) => result.set(p.id, floors[i]))
  return result
}

export function participantsOf(event: EventDoc, splitAmong: string[]): Member[] {
  if (splitAmong.length === 0) return event.members
  const set = new Set(splitAmong)
  return event.members.filter((m) => set.has(m.id))
}

export interface MemberBalance {
  paid: number
  consumed: number
  sent: number
  received: number
}

export function computeMemberBalances(event: EventDoc): Map<string, MemberBalance> {
  const map = new Map<string, MemberBalance>()
  for (const m of event.members) map.set(m.id, { paid: 0, consumed: 0, sent: 0, received: 0 })
  for (const e of event.expenses) {
    const payer = map.get(e.paidBy)
    if (payer) payer.paid += e.amount
    for (const [id, share] of splitCents(e.amount, participantsOf(event, e.splitAmong))) {
      const b = map.get(id)
      if (b) b.consumed += share
    }
  }
  for (const p of event.payments) {
    const from = map.get(p.from)
    const to = map.get(p.to)
    if (from) from.sent += p.amount
    if (to) to.received += p.amount
  }
  return map
}

export function computeUnits(event: EventDoc): Unit[] {
  const balances = computeMemberBalances(event)
  const groupsById = new Map(event.groups.map((g) => [g.id, g]))
  const units = new Map<string, Unit>()
  for (const m of event.members) {
    const id = unitIdOf(m)
    let unit = units.get(id)
    if (!unit) {
      const group = m.groupId ? groupsById.get(m.groupId) : undefined
      unit = {
        id,
        name: group?.name ?? m.name,
        isGroup: !!group,
        memberIds: [],
        paid: 0,
        consumed: 0,
        balance: 0,
      }
      units.set(id, unit)
    }
    const b = balances.get(m.id)!
    unit.memberIds.push(m.id)
    unit.paid += b.paid
    unit.consumed += b.consumed
    // Paying someone reduces your debt; receiving a payment reduces what you're owed.
    unit.balance += b.paid - b.consumed + b.sent - b.received
  }
  return [...units.values()]
}

/**
 * Whether a balance counts as settled. With rounding up, a credit smaller than one step is the
 * extra someone paid when rounding; asking for it back would just bounce coins around.
 */
export function isSettled(balance: number, stepCents = 0): boolean {
  if (Math.abs(balance) < 1) return true
  return stepCents > 0 && balance > 0 && balance < stepCents
}

function roundUp(cents: number, stepCents: number): number {
  return stepCents > 0 ? Math.ceil(cents / stepCents) * stepCents : cents
}

/**
 * Greedy minimal-transfer settlement between units (largest debtor pays largest creditor).
 * With `stepCents`, each transfer is rounded UP to the step (13,10 → 14) so whoever put the
 * money in never ends up short.
 */
export function computeTransfers(units: Unit[], stepCents = 0): Transfer[] {
  const open = units.filter((u) => !isSettled(u.balance, stepCents))
  const debtors = open
    .filter((u) => u.balance < 0)
    .map((u) => ({ id: u.id, amount: -u.balance }))
    .sort((a, b) => b.amount - a.amount)
  const creditors = open
    .filter((u) => u.balance > 0)
    .map((u) => ({ id: u.id, amount: u.balance }))
    .sort((a, b) => b.amount - a.amount)
  const transfers: Transfer[] = []
  let i = 0
  let j = 0
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].amount, creditors[j].amount)
    if (amount > 0) transfers.push({ from: debtors[i].id, to: creditors[j].id, amount })
    debtors[i].amount -= amount
    creditors[j].amount -= amount
    if (debtors[i].amount === 0) i++
    if (creditors[j].amount === 0) j++
  }
  return transfers
    .map((t) => ({ ...t, amount: roundUp(t.amount, stepCents) }))
    .filter((t) => t.amount > 0)
}

/** Everything the "Saldos" view shows, computed once with the event's rounding rules. */
export function summarize(event: EventDoc) {
  const step = (event.rounding ?? 0) * 100
  const units = computeUnits(event)
  const transfers = computeTransfers(units, step)
  // With rounding up, whoever received a bit extra has nobody left to pay back: they're done.
  const involved = new Set(transfers.flatMap((t) => [t.from, t.to]))
  const settled = (u: Unit) => isSettled(u.balance, step) || (step > 0 && !involved.has(u.id))
  const total = event.expenses.reduce((a, e) => a + e.amount, 0)
  return { step, units, transfers, settled, total }
}
