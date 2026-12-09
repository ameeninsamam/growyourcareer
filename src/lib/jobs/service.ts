import { JOB_SOURCES } from "./sources";
import { isExpired } from "./filters";
import type { Job } from "./types";

export interface SourceStatus {
  id: string;
  name: string;
  kind: string;
  ok: boolean;
  jobCount: number;
  error?: string;
}

export interface JobCatalogue {
  /** Open (non-expired) jobs from every source. */
  jobs: Job[];
  /** How many expired listings were removed. */
  expiredCount: number;
  /** Per-source health, so one broken source never takes down the dashboard. */
  sources: SourceStatus[];
}

/**
 * Collect jobs from every connected source.
 *
 * Phase 1: reads live from the sources on each request (fine for sample data).
 * Phase 3: jobs will be stored in Supabase, de-duplicated, and refreshed on a
 * schedule instead of on every page view.
 */
export async function getJobCatalogue(now: Date = new Date()): Promise<JobCatalogue> {
  const results = await Promise.allSettled(JOB_SOURCES.map((s) => s.fetchJobs()));

  const all: Job[] = [];
  const sources: SourceStatus[] = results.map((r, i) => {
    const s = JOB_SOURCES[i];
    if (r.status === "fulfilled") {
      all.push(...r.value);
      return { id: s.id, name: s.name, kind: s.licence.kind, ok: true, jobCount: r.value.length };
    }
    return {
      id: s.id,
      name: s.name,
      kind: s.licence.kind,
      ok: false,
      jobCount: 0,
      error: r.reason instanceof Error ? r.reason.message : String(r.reason),
    };
  });

  const open = all.filter((j) => !isExpired(j, now));
  return { jobs: open, expiredCount: all.length - open.length, sources };
}

export async function getJobById(id: string, now: Date = new Date()): Promise<Job | undefined> {
  const { jobs } = await getJobCatalogue(now);
  return jobs.find((j) => j.id === id);
}
