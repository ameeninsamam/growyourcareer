"use server";

import { updateTag } from "next/cache";
import { isDatabaseConfigured } from "@/lib/db/supabase-server";
import { LIVE_SOURCES } from "@/lib/jobs/sources";
import { JOBS_CACHE_TAG, refreshStaleSources } from "@/lib/jobs/store";

export type SearchNowResult = { ok: boolean; message: string };

/**
 * "Run search now": ask every connected source for new vacancies.
 * Sources are fetched at most once an hour (their terms ask for this), so a second click
 * inside the hour honestly reports that nothing new was fetched.
 */
export async function runSearchNow(): Promise<SearchNowResult> {
  const sources = LIVE_SOURCES.filter((s) => s.isEnabled());
  if (!isDatabaseConfigured()) {
    return { ok: true, message: "Listings refresh automatically about once an hour. The database isn't connected, so a manual search isn't available." };
  }
  const results = await refreshStaleSources(sources);
  const names = new Map(sources.map((s) => [s.id, s.name]));
  const done = results.filter((r) => r.status === "success");
  const failed = results.filter((r) => r.status === "failed");
  if (done.length) updateTag(JOBS_CACHE_TAG);

  const parts: string[] = [];
  for (const r of done) parts.push(`${names.get(r.sourceId)}: ${r.status === "success" ? r.jobs : 0} vacancies checked`);
  for (const r of failed) parts.push(`${names.get(r.sourceId)} could not be reached`);
  if (!done.length && !failed.length) {
    return { ok: true, message: "Every source was already searched within the last hour (sources ask us not to check more often). The list is up to date." };
  }
  return { ok: failed.length === 0, message: `Search finished. ${parts.join(" · ")}.` };
}
