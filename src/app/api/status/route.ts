import { connection } from "next/server";
import { getServerSupabase, isDatabaseConfigured } from "@/lib/db/supabase-server";
import { describeKey, describePublishableKey, describeUrl, hasStraySpaces } from "@/lib/db/diagnose";
import { LIVE_SOURCES } from "@/lib/jobs/sources";

/**
 * GET /api/status — health check for the setup.
 * Shows whether the database settings are present and working, and the last
 * import of each job source. It never shows keys or other secrets.
 */
export async function GET() {
  await connection(); // always run fresh, never cached

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  const settings = {
    SUPABASE_URL: describeUrl(url),
    SUPABASE_SECRET_KEY: describeKey(key),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: describePublishableKey(
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    ),
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ? describeUrl(process.env.NEXT_PUBLIC_SUPABASE_URL) : "not set (SUPABASE_URL is used instead)",
    strayspaces: hasStraySpaces(url) || hasStraySpaces(key) ? "yes: remove spaces/line breaks before or after the values" : "no",
  };

  const sources = LIVE_SOURCES.map((s) => ({ id: s.id, enabled: s.isEnabled() }));

  if (!isDatabaseConfigured()) {
    return Response.json({
      database: { connected: false, problem: "Settings missing in Vercel (or the app was not redeployed after adding them)." },
      settings,
      sources,
    });
  }

  const db = getServerSupabase()!;
  // A normal (non-"head") request, so that any error comes back with its full message.
  const jobs = await db.from("jobs").select("id", { count: "exact" }).limit(1);
  const runs = await db
    .from("job_import_runs")
    .select("source_id,status,started_at,finished_at,jobs_received,error")
    .order("started_at", { ascending: false })
    .limit(8);

  // Phase 4 tables: profiles, CVs and the private CV storage folder.
  const profiles = await db.from("profiles").select("user_id", { count: "exact" }).limit(1);
  const bucket = await db.storage.getBucket("cvs");
  const accounts = {
    setupRun: !profiles.error && !bucket.error,
    profilesStored: profiles.count ?? null,
    cvStorage: bucket.error ? "missing (run supabase/migrations/0002_profiles.sql)" : bucket.data?.public ? "PUBLIC (unsafe!)" : "private (correct)",
  };

  const describe = (e: { message?: string; code?: string; hint?: string | null }) =>
    ([e.message, e.code && `code ${e.code}`, e.hint].filter(Boolean).join(" · ") || "no details returned") +
    (/fetch failed|ENOTFOUND|ECONNREFUSED/i.test(e.message ?? "") ? " (cannot reach the database: check SUPABASE_URL)" : "");

  const problem = jobs.error
    ? `Cannot read the jobs table: ${describe(jobs.error)}${
        /relation .* does not exist|Could not find the table/i.test(jobs.error.message)
          ? " (the setup SQL has not been run in Supabase)"
          : ""
      }`
    : runs.error
      ? `Cannot read the import log: ${describe(runs.error)}`
      : undefined;

  return Response.json({
    database: { connected: !problem, problem: problem ?? null, jobsStored: jobs.count ?? null },
    settings,
    accounts,
    sources,
    // For successful imports the "error" column holds a note instead, so show it under that name.
    recentImports: (runs.data ?? []).map(({ error, ...r }) => (r.status === "success" ? { ...r, note: error } : { ...r, error })),
  });
}
