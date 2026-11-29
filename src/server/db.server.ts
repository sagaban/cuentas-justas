import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Client } from '@libsql/client'
import type { EventDoc } from '@/lib/types'

/**
 * Storage: Turso (libSQL) in production via TURSO_DATABASE_URL + TURSO_AUTH_TOKEN, or a local
 * SQLite file in development (DATA_DIR, default ./data).
 */
let clientPromise: Promise<Client> | undefined

async function createDb(): Promise<Client> {
  const remoteUrl = process.env.TURSO_DATABASE_URL
  let client: Client
  if (remoteUrl) {
    // HTTP client: no native binaries, works on serverless platforms.
    const { createClient } = await import('@libsql/client/web')
    client = createClient({ url: remoteUrl, authToken: process.env.TURSO_AUTH_TOKEN })
  } else {
    // Serverless filesystems are ephemeral: a local file there silently loses data.
    if (process.env.VERCEL) throw new Error('TURSO_DATABASE_URL no está configurada en este deploy')
    const dir = process.env.DATA_DIR ?? join(process.cwd(), 'data')
    mkdirSync(dir, { recursive: true })
    const { createClient } = await import('@libsql/client')
    client = createClient({ url: `file:${join(dir, 'cuentas-justas.sqlite')}` })
  }
  await client.execute(`
    CREATE TABLE IF NOT EXISTS events (
      id         TEXT PRIMARY KEY,
      version    INTEGER NOT NULL,
      data       TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    )
  `)
  return client
}

/** Non-secret description of the storage in use, for /api/health. */
export async function storageInfo() {
  const remoteUrl = process.env.TURSO_DATABASE_URL
  await (await db()).execute('SELECT 1')
  return remoteUrl
    ? { storage: 'turso', host: new URL(remoteUrl.replace(/^libsql:/, 'https:')).host }
    : { storage: 'file', host: null }
}

function db(): Promise<Client> {
  clientPromise ??= createDb().catch((err) => {
    clientPromise = undefined
    throw err
  })
  return clientPromise
}

export async function loadEvent(id: string): Promise<EventDoc | null> {
  const rs = await (await db()).execute({ sql: 'SELECT data FROM events WHERE id = ?', args: [id] })
  const row = rs.rows[0]
  return row ? (JSON.parse(String(row.data)) as EventDoc) : null
}

export async function loadVersion(id: string): Promise<number | null> {
  const rs = await (await db()).execute({ sql: 'SELECT version FROM events WHERE id = ?', args: [id] })
  const row = rs.rows[0]
  return row ? Number(row.version) : null
}

export async function insertEvent(doc: EventDoc): Promise<void> {
  await (await db()).execute({
    sql: 'INSERT INTO events (id, version, data, updated_at) VALUES (?, ?, ?, ?)',
    args: [doc.id, doc.version, JSON.stringify(doc), Date.now()],
  })
}

export async function deleteEvent(id: string): Promise<boolean> {
  const rs = await (await db()).execute({ sql: 'DELETE FROM events WHERE id = ?', args: [id] })
  return rs.rowsAffected > 0
}

/**
 * Read-modify-write with optimistic concurrency: the UPDATE only succeeds if nobody changed the
 * event since we read it; otherwise we re-read and re-apply. Safe across serverless instances.
 */
export async function updateEvent(id: string, mutate: (doc: EventDoc) => EventDoc): Promise<EventDoc | null> {
  const client = await db()
  for (let attempt = 0; attempt < 8; attempt++) {
    const current = await loadEvent(id)
    if (!current) return null
    const next = mutate(current)
    const rs = await client.execute({
      sql: 'UPDATE events SET version = ?, data = ?, updated_at = ? WHERE id = ? AND version = ?',
      args: [next.version, JSON.stringify(next), Date.now(), id, current.version],
    })
    if (rs.rowsAffected === 1) return next
  }
  throw new Error('El evento está recibiendo muchos cambios a la vez. Probá de nuevo.')
}
