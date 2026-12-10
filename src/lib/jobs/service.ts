import { cacheLife } from "next/cache";
import { after } from "next/server";
import { isDatabaseConfigured } from "../db/supabase-server";
import { readJobsFromDb, refreshStaleSources } from "./store";
import { LIVE_SOURCES, SAMPLE_SOURCE } from "./sources";
import type { JobSource } from "./sources/types";
import { isExpired } from "./filters";
import { dedupeJobs } from "./dedupe";
import type { Job } from "./types";

export interface SourceStatus {
  id: string;
  name: string;
  homepage?: string;
  kind: string;
  ok: boolean;
  jobCount: number;
  error?: string;
}

export interface JobCatalogue {
  /** Open (non-expired), de-duplicated jobs from every source. */
  jobs: Job[];
  expiredCount: number;
  duplicatesRemoved: number;
  sources: SourceStatus[];
  /** "live" = real jobs; "sample" = sample jobs by choice; "fallback" = sample jobs because live sources failed. */
  mode: "live" | "sample" | "fallback";
  /** Where the jobs came from this time: our database (Phase 3) or fetched directly from the sources. */
  storage: "database" | "direct";
  /** When the newest job was last confirmed by its source (database mode only). */
  lastUpdated?: string;
}

/**
 * Ask the database to refresh any source that is due, after the page has been sent.
 * Each server instance checks at most every 5 minutes; the database itself
 * makes sure each source is fetched at most once an hour.
 */
let lastRefreshCheck = 0;
function scheduleRefresh(sources: JobSource[]) {
  if (Date.now() - lastRefreshCheck < 5 * 60_000) return;
  lastRefreshCheck = Date.now();
  after(async () => {
    try {
      const results = await refreshStaleSources(sources);
      const done = results.filter((r) => r.status !== "skipped");
      if (done.length) console.log("[jobs] refresh:", JSON.stringify(done));
    } catch (err) {
      console.error("[jobs] refresh crashed:", err);
    }
  });
}

type FetchResult = { ok: true; jobs: Job[] } | { ok: false; error: string };

/**
 * Fetch one source, cached on the server.
 * Success is kept for 1 hour (Jobicy asks for no more than hourly polling).
 * Failures are kept for only 5 minutes so we retry soon.
 * We return { ok: false } rather than throw, because thrown errors lose
 * their message when they cross the cache boundary.
 */
async function fetchSourceCached(sourceId: string): Promise<FetchResult> {
  "use cache";
  const source = LIVE_SOURCES.find((s) => s.id === sourceId);
  try {
    if (!source) throw new Error(`Unknown source ${sourceId}`);
    const jobs = await source.fetchJobs();
    cacheLife({ stale: 300, revalidate: 3600, expire: 86_400 });
    return { ok: true, jobs };
  } catch (err) {
    cacheLife({ stale: 60, revalidate: 300, expire: 600 });
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[jobs] source "${sourceId}" failed:`, message);
    return { ok: false, error: message };
  }
}

function status(source: JobSource, r: FetchResult): SourceStatus {
  return {
    id: source.id,
    name: source.name,
    homepage: source.homepage,
    kind: source.licence.kind,
    ok: r.ok,
    jobCount: r.ok ? r.jobs.length : 0,
    error: r.ok ? undefined : r.error,
  };
}

export async function getJobCatalogue(now: Date = new Date()): Promise<JobCatalogue> {
  const enabled = LIVE_SOURCES.filter((s) => s.isEnabled());

  // Phase 3: read from our database when it is set up and has jobs.
  if (isDatabaseConfigured() && !SAMPLE_SOURCE.isEnabled()) {
    scheduleRefresh(enabled);
    const stored = await readJobsFromDb();
    if (stored.ok && stored.jobs.length > 0) {
      const open = stored.jobs.filter((j) => !isExpired(j, now));
      const { jobs, duplicatesRemoved } = dedupeJobs(open);
      const counts = new Map<string, number>();
      for (const j of stored.jobs) counts.set(j.sourceId, (counts.get(j.sourceId) ?? 0) + 1);
      const sources: SourceStatus[] = enabled
        .filter((s) => counts.has(s.id))
        .map((s) => ({ id: s.id, name: s.name, homepage: s.homepage, kind: s.licence.kind, ok: true, jobCount: counts.get(s.id)! }));
      return {
        jobs,
        expiredCount: stored.jobs.length - open.length,
        duplicatesRemoved,
        sources,
        mode: "live",
        storage: "database",
        lastUpdated: stored.lastUpdated,
      };
    }
    // Empty (first run) or unreachable: carry on and fetch directly, so visitors still see jobs.
  }

  const results = await Promise.all(enabled.map((s) => fetchSourceCached(s.id)));

  const all: Job[] = [];
  const sources = results.map((r, i) => {
    if (r.ok) all.push(...r.jobs);
    return status(enabled[i], r);
  });

  let mode: JobCatalogue["mode"] = "live";
  if (SAMPLE_SOURCE.isEnabled()) {
    mode = "sample";
  } else if (all.length === 0) {
    mode = "fallback"; // never show an empty dashboard without explanation
  }
  if (mode !== "live") {
    const sample = await SAMPLE_SOURCE.fetchJobs();
    all.push(...sample);
    sources.push(status(SAMPLE_SOURCE, { ok: true, jobs: sample }));
  }

  const open = all.filter((j) => !isExpired(j, now));
  const { jobs, duplicatesRemoved } = dedupeJobs(open);
  return { jobs, expiredCount: all.length - open.length, duplicatesRemoved, sources, mode, storage: "direct" };
}

export async function getJobById(id: string, now: Date = new Date()): Promise<Job | undefined> {
  const { jobs } = await getJobCatalogue(now);
  return jobs.find((j) => j.id === id);
}
