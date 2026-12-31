import { DatabaseSync } from 'node:sqlite'
import { randomBytes, createHash } from 'node:crypto'
import type { Mode } from '../src/game/rules'
import type { Match } from '../src/game/match'
import type { Totals } from '../src/net/protocol'
const digest = (s: string) => createHash('sha256').update(s).digest('hex')
export class Ledger {
  readonly db: DatabaseSync
  constructor(filename: string) {
    this.db = new DatabaseSync(filename)
    this.db.exec(`CREATE TABLE IF NOT EXISTS identities (id TEXT PRIMARY KEY);
   CREATE TABLE IF NOT EXISTS results (
    round TEXT, id TEXT REFERENCES identities(id), humans INTEGER, bots INTEGER, place INTEGER,
    kills INTEGER, damage INTEGER, time REAL, created TEXT DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(round,id));
    CREATE INDEX IF NOT EXISTS by_player ON results(id)`)
    if (
      !this.db
        .prepare('PRAGMA table_info(results)')
        .all()
        .some((col) => col.name === 'mode')
    )
      this.db.exec("ALTER TABLE results ADD COLUMN mode TEXT NOT NULL DEFAULT 'royale'")
  }
  identify(supplied: string) {
    const known =
      /^[a-f0-9]{64}$/.test(supplied) &&
      this.db.prepare('SELECT 1 FROM identities WHERE id=?').get(digest(supplied))
    const token = known ? supplied : randomBytes(32).toString('hex'),
      id = digest(token)
    if (!known) this.db.prepare('INSERT INTO identities(id) VALUES(?)').run(id)
    return { id, token }
  }
  record(round: string, key: string, m: Match, id: number) {
    const a = m.actors[id],
      rank = m.seats[id].rank
    if (m.training || !rank || !m.online || (!m.finished && a.hp)) return
    this.db
      .prepare(
        'INSERT OR IGNORE INTO results(round,id,humans,bots,place,kills,damage,time,mode) VALUES (?,?,?,?,?,?,?,?,?)',
      )
      .run(
        round,
        key,
        m.humans,
        m.options.count - m.humans,
        rank,
        a.kills,
        Math.round(a.damage),
        m.time,
        m.dom ? 'domination' : 'royale',
      )
  }
  read(key: string, mode: Mode = 'royale'): Totals {
    return this.db
      .prepare(
        `SELECT COUNT(*) games, COALESCE(SUM(place=1),0) wins,COALESCE(SUM(kills),0) kills,COALESCE(MAX(kills),0) best,COALESCE(SUM(damage),0) damage,COALESCE(SUM(time),0) time FROM results WHERE id=? AND mode=?`,
      )
      .get(key, mode) as unknown as Totals
  }
}
