import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getServerSupabase } from "../db/supabase-server";
import { JOB_COLUMNS, jobToRow, rowToJob, type JobRow } from "../db/job-rows";
import type { JobSource } from "./sources/types";
import type { Job } from "./types";

/**
 * The database side of the job catalogue (Phase 3).
 *
 *   readJobsFromDb()      what the dashboard shows (cached for 5 minutes)
 *   refreshStaleSources() fetches from each source that is due (at most hourly)
 *                         and saves the results. Runs in the background after a page loads.
 */

const MAX_JOBS = 3000; // plenty for now; Phase 5 moves search into the database
const PAGE_SIZE = 1000; // Supabase returns at most 1000 rows per request
const KEEP_WITHOUT_EXPIRY_DAYS = 45;

export type DbReadResult =
  | { ok: true; jobs: Job[]; lastUpdated?: string }
  | { ok: false; error: string };

export const JOBS_CACHE_TAG = "jobs";

export async function readJobsFromDb(): Promise<DbReadResult> {
  "use cache";
  cacheTag(JOBS_CACHE_TAG);
  const db = getServerSupabase();
  if (!db) {
    cacheLife({ stale: 30, revalidate: 60, expire: 300 });
    return { ok: false, error: "Database not configured" };
  }

  const nowIso = new Date().toISOString();
  const seenCutoff = new Date(Date.now() - KEEP_WITHOUT_EXPIRY_DAYS * 86_400_000).toISOString();
  const rows: JobRow[] = [];

  for (let from = 0; from < MAX_JOBS; from += PAGE_SIZE) {
    const { data, error } = await db
      .from("jobs")
      .select(JOB_COLUMNS)
      .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
      .gt("last_seen_at", seenCutoff)
      .order("posted_at", { ascending: false })
      .order("id", { ascending: true }) // stable order so pages never overlap
      .range(from, from + PAGE_SIZE - 1);
    if (error) {
      console.error("[jobs] database read failed:", error.message);
      cacheLife({ stale: 30, revalidate: 30, expire: 60 });
      return { ok: false, error: error.message };
    }
    rows.push(...((data ?? []) as unknown as JobRow[]));
    if (!data || data.length < PAGE_SIZE) break;
  }

  // An empty database (first run) is re-checked quickly; a filled one every 5 minutes.
  if (rows.length === 0) cacheLife({ stale: 15, revalidate: 15, expire: 60 });
  else cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  const lastUpdated = rows.reduce<string | undefined>(
    (latest, r) => (!latest || r.last_seen_at > latest ? r.last_seen_at : latest),
    undefined,
  );
  return { ok: true, jobs: rows.map(rowToJob), lastUpdated };
}

export type ImportResult =
  | { sourceId: string; status: "skipped" }
  | { sourceId: string; status: "success"; jobs: number }
  | { sourceId: string; status: "failed"; error: string };

/** Fetch one source and save its jobs, if it is due. The database decides "due" (see begin_job_import). */
export async function importSource(source: JobSource): Promise<ImportResult> {
  const db = getServerSupabase();
  if (!db) return { sourceId: source.id, status: "failed", error: "Database not configured" };

  const { data: runId, error: lockError } = await db.rpc("begin_job_import", { p_source: source.id });
  if (lockError) return { sourceId: source.id, status: "failed", error: lockError.message };
  if (runId === null || runId === undefined) return { sourceId: source.id, status: "skipped" };

  try {
    const jobs = await source.fetchJobs();
    const seenAt = new Date().toISOString();
    const rows = dedupeById(jobs).map((j) => jobToRow(j, seenAt));
    for (let i = 0; i < rows.length; i += 200) {
      const { error } = await db.from("jobs").upsert(rows.slice(i, i + 200), { onConflict: "id" });
      if (error) throw new Error(`Saving jobs failed: ${error.message}`);
    }
    await db
      .from("job_import_runs")
      .update({
        status: "success",
        finished_at: new Date().toISOString(),
        jobs_received: rows.length,
        // On a successful import this column holds a note (e.g. which employer boards answered), not an error.
        error: source.lastImportNote?.()?.slice(0, 2000) ?? null,
      })
      .eq("id", runId);
    return { sourceId: source.id, status: "success", jobs: rows.length };
  } catch (err) {
    const message = (err instanceof Error ? err.message : String(err)).slice(0, 2000);
    await db
      .from("job_import_runs")
      .update({ status: "failed", finished_at: new Date().toISOString(), error: message })
      .eq("id", runId);
    console.error(`[jobs] import of "${source.id}" failed:`, message);
    return { sourceId: source.id, status: "failed", error: message };
  }
}

/** A source can list the same job twice in one response; the database would reject that batch. */
function dedupeById(jobs: Job[]): Job[] {
  return [...new Map(jobs.map((j) => [j.id, j])).values()];
}

/** Import every enabled source that is due, then tidy up old records. */
export async function refreshStaleSources(sources: JobSource[]): Promise<ImportResult[]> {
  const results = await Promise.all(sources.map((s) => importSource(s)));
  if (results.some((r) => r.status === "success")) {
    const { error } = await getServerSupabase()!.rpc("cleanup_old_jobs");
    if (error) console.error("[jobs] cleanup failed:", error.message);
  }
  return results;
}
