import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { EventDoc } from '@/lib/types'

let db: DatabaseSync | undefined

function getDb(): DatabaseSync {
  if (db) return db
  const dir = process.env.DATA_DIR ?? join(process.cwd(), 'data')
  mkdirSync(dir, { recursive: true })
  db = new DatabaseSync(join(dir, 'cuentas-justas.sqlite'))
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS events (
      id         TEXT PRIMARY KEY,
      version    INTEGER NOT NULL,
      data       TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `)
  return db
}

export function loadEvent(id: string): EventDoc | null {
  const row = getDb().prepare('SELECT data FROM events WHERE id = ?').get(id) as { data: string } | undefined
  return row ? (JSON.parse(row.data) as EventDoc) : null
}

export function loadVersion(id: string): number | null {
  const row = getDb().prepare('SELECT version FROM events WHERE id = ?').get(id) as { version: number } | undefined
  return row ? row.version : null
}

export function insertEvent(doc: EventDoc): void {
  getDb()
    .prepare('INSERT INTO events (id, version, data, updated_at) VALUES (?, ?, ?, ?)')
    .run(doc.id, doc.version, JSON.stringify(doc), Date.now())
}

/**
 * Read-modify-write inside an immediate transaction. node:sqlite is synchronous, so within a
 * single Node process this is fully serialized and concurrent edits can't clobber each other.
 */
export function updateEvent(id: string, mutate: (doc: EventDoc) => EventDoc): EventDoc | null {
  const conn = getDb()
  conn.exec('BEGIN IMMEDIATE')
  try {
    const current = loadEvent(id)
    if (!current) {
      conn.exec('ROLLBACK')
      return null
    }
    const next = mutate(current)
    conn
      .prepare('UPDATE events SET version = ?, data = ?, updated_at = ? WHERE id = ?')
      .run(next.version, JSON.stringify(next), Date.now(), id)
    conn.exec('COMMIT')
    return next
  } catch (err) {
    conn.exec('ROLLBACK')
    throw err
  }
}
