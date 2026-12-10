import { revalidateTag } from "next/cache";
import { isDatabaseConfigured } from "@/lib/db/supabase-server";
import { LIVE_SOURCES } from "@/lib/jobs/sources";
import { JOBS_CACHE_TAG, refreshStaleSources } from "@/lib/jobs/store";

/**
 * Daily scheduled job search (Vercel Cron, see vercel.json).
 * Safe to call any time: the database refuses to fetch a source more than once an hour.
 * If CRON_SECRET is set in Vercel, only Vercel's scheduler (which sends it) may call this.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "unauthorised" }, { status: 401 });
  }
  if (!isDatabaseConfigured()) return Response.json({ ok: false, error: "database not configured" }, { status: 503 });
  const results = await refreshStaleSources(LIVE_SOURCES.filter((s) => s.isEnabled()));
  if (results.some((r) => r.status === "success")) revalidateTag(JOBS_CACHE_TAG, "max");
  return Response.json({ ok: true, results });
}
