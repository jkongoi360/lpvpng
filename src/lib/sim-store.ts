// Saved simulator state, per user: the candidate setup for each electorate
// (names + home tribal groups) and completed ward-by-ward counts.
// NODE-RUNTIME ONLY (better-sqlite3).
import { getDb } from "@/lib/db";

let ready = false;
function db() {
  const d = getDb();
  if (!ready) {
    d.exec(`
      CREATE TABLE IF NOT EXISTS sim_setups (
        user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        electorate_slug TEXT NOT NULL,
        data            TEXT NOT NULL,
        updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
        PRIMARY KEY (user_id, electorate_slug)
      );
      CREATE TABLE IF NOT EXISTS sim_runs (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        electorate_slug TEXT NOT NULL,
        candidate_count INTEGER NOT NULL,
        winner_name     TEXT NOT NULL,
        winner_votes    INTEGER NOT NULL,
        winner_pct      REAL NOT NULL,
        rounds          INTEGER NOT NULL,
        data            TEXT NOT NULL,
        created_at      TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_sim_runs_user ON sim_runs(user_id, electorate_slug, id);
    `);
    ready = true;
  }
  return d;
}

export type SetupCandidate = { name: string; homeGroup: string; popularity?: number };
// wardId -> popularity per candidate position (null = use the candidate's default)
export type WardPopularity = Record<string, (number | null)[]>;
export type Setup = { candidates: SetupCandidate[]; wardPopularity: WardPopularity };

export function getSetup(userId: number, slug: string): Setup | null {
  const row = db()
    .prepare("SELECT data FROM sim_setups WHERE user_id = ? AND electorate_slug = ?")
    .get(userId, slug) as { data: string } | undefined;
  if (!row) return null;
  try {
    const d = JSON.parse(row.data) as Partial<Setup>;
    return { candidates: d.candidates ?? [], wardPopularity: d.wardPopularity ?? {} };
  } catch {
    return null;
  }
}

export function saveSetup(userId: number, slug: string, setup: Setup): void {
  db()
    .prepare(
      `INSERT INTO sim_setups (user_id, electorate_slug, data, updated_at)
       VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT (user_id, electorate_slug)
       DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`
    )
    .run(userId, slug, JSON.stringify(setup));
}

export type RunSummary = {
  id: number;
  candidateCount: number;
  winnerName: string;
  winnerVotes: number;
  winnerPct: number;
  rounds: number;
  createdAt: string;
};

export function listRuns(userId: number, slug: string): RunSummary[] {
  return db()
    .prepare(
      `SELECT id, candidate_count AS candidateCount, winner_name AS winnerName,
              winner_votes AS winnerVotes, winner_pct AS winnerPct, rounds,
              created_at AS createdAt
       FROM sim_runs WHERE user_id = ? AND electorate_slug = ?
       ORDER BY id DESC LIMIT 100`
    )
    .all(userId, slug) as RunSummary[];
}

export function saveRun(
  userId: number,
  slug: string,
  s: Omit<RunSummary, "id" | "createdAt">,
  data: string
): number {
  const r = db()
    .prepare(
      `INSERT INTO sim_runs (user_id, electorate_slug, candidate_count, winner_name,
         winner_votes, winner_pct, rounds, data)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(userId, slug, s.candidateCount, s.winnerName, s.winnerVotes, s.winnerPct, s.rounds, data);
  return Number(r.lastInsertRowid);
}

export function getRun(
  userId: number,
  id: number
): (RunSummary & { electorateSlug: string; data: unknown }) | null {
  const row = db()
    .prepare(
      `SELECT id, electorate_slug AS electorateSlug, candidate_count AS candidateCount,
              winner_name AS winnerName, winner_votes AS winnerVotes, winner_pct AS winnerPct,
              rounds, created_at AS createdAt, data
       FROM sim_runs WHERE user_id = ? AND id = ?`
    )
    .get(userId, id) as (RunSummary & { electorateSlug: string; data: string }) | undefined;
  if (!row) return null;
  try {
    return { ...row, data: JSON.parse(row.data) };
  } catch {
    return null;
  }
}

export function deleteRun(userId: number, id: number): boolean {
  return db().prepare("DELETE FROM sim_runs WHERE user_id = ? AND id = ?").run(userId, id).changes > 0;
}
