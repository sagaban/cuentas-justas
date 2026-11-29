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

/** Shopping planner entry: what needs to be bought and who's in charge of it. */
export interface ShoppingItem {
  id: string
  name: string
  assignee: string | null
  done: boolean
  createdAt: number
}

export interface EventDoc {
  id: string
  name: string
  currency: string
  createdAt: number
  /** Optional ISO date (YYYY-MM-DD) and free-text place. */
  date?: string | null
  place?: string | null
  /** Incremented on every change; used to cheaply poll for updates. */
  version: number
  /** Round suggested transfers to this many currency units (0/undefined = exact). */
  rounding?: number
  members: Member[]
  groups: Group[]
  expenses: Expense[]
  payments: Payment[]
  /** Older events may not have it. */
  items?: ShoppingItem[]
}

export const ROUNDING_STEPS = [0, 1, 10, 100] as const

export const DEFAULT_CURRENCY = 'EUR'

export const CURRENCIES = ['EUR', 'ARS', 'USD', 'UYU', 'CLP', 'MXN', 'BRL', 'COP', 'PEN'] as const
