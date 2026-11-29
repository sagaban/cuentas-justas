/** All money amounts are stored as integers in minor units (cents). */

export interface Member {
  id: string
  name: string
  /** Family group this person belongs to. Groups settle debts as a single unit. */
  groupId: string | null
  /** How many "shares" this person consumes (1 = adult, 0.5 = kid, 0 = doesn't count). */
  weight: number
}

export interface Group {
  id: string
  name: string
}

export interface Expense {
  id: string
  description: string
  amount: number
  paidBy: string
  /** Member ids sharing this expense. Empty means "everyone", including people who join later. */
  splitAmong: string[]
  createdAt: number
}

/** A settlement already made: `from` handed `amount` to `to`. */
export interface Payment {
  id: string
  from: string
  to: string
  amount: number
  createdAt: number
}

export interface EventDoc {
  id: string
  name: string
  currency: string
  createdAt: number
  /** Incremented on every change; used to cheaply poll for updates. */
  version: number
  /** Round suggested transfers to this many currency units (0/undefined = exact). */
  rounding?: number
  members: Member[]
  groups: Group[]
  expenses: Expense[]
  payments: Payment[]
}

export const ROUNDING_STEPS = [0, 1, 10, 100] as const

export const CURRENCIES = ['ARS', 'USD', 'EUR', 'UYU', 'CLP', 'MXN', 'BRL', 'COP', 'PEN'] as const
