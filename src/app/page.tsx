import Link from "next/link";
import { HomeBoard } from "@/components/home/home-board";
import type { HomeJob } from "@/components/home/next-actions";
import { RunSearchButton } from "@/components/overview/run-search";
import { Notice } from "@/components/ui";
import { formatAgo, formatPosted } from "@/lib/format";
import { getNow, getProfileContext, getScoredJobs, type ScoredJob } from "@/lib/workspace/server";
import { snapshotOf } from "@/lib/workspace/snapshot";

const DAY = 86_400_000;

/** Home answers four questions: what's new, what suits me best, what needs my approval, and what to do next. */
export default async function Home({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const accountDeleted = params.deleted === "1";
  // Supabase sends people here with ?error_code=... when a sign-in link has expired or was already used.
  const signInFailed = typeof params.error_code === "string" || params.error === "access_denied";

  const [now, catalogue, ctx] = await Promise.all([getNow(), getScoredJobs(), getProfileContext()]);
  const toHome = ({ job, match }: ScoredJob): HomeJob => ({
    ...snapshotOf(job, match),
    reason: match.reasons[0],
    gap: match.missingRequired[0],
    postedLabel: formatPosted(job.postedAt, now),
  });
  const ranked = [...catalogue.items].sort((a, b) => b.match.score - a.match.score);
  const strong = ranked.filter((i) => i.match.band === "strong");
  const good = (i: ScoredJob) => i.match.band === "strong" || i.match.band === "potential";
  const best = (strong.length ? strong : ranked.filter(good)).slice(0, 12).map(toHome);
  const fresh = ranked.filter((i) => good(i) && now.getTime() - new Date(i.job.postedAt).getTime() <= 3 * DAY).slice(0, 12).map(toHome);
  const needsSetup = ctx.mode === "live" && (!ctx.hasCv || (ctx.profile.skills.length === 0 && ctx.profile.targetTitles.length === 0));
  const firstName = ctx.mode === "demo" ? "DEMO candidate" : ctx.profile.fullName.split(" ")[0] || "";
  const failed = catalogue.sources.filter((s) => !s.ok);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      {signInFailed && (
        <Notice>
          <strong>That sign-in link didn&apos;t work.</strong> Links work once, expire after an hour, and stop working when a newer one is requested.{" "}
          <Link href="/login" className="font-medium underline">
            Request a new sign-in link
          </Link>
          .
        </Notice>
      )}
      {accountDeleted && <Notice tone="good">Your account, profile and CV files have been permanently deleted.</Notice>}
      {catalogue.mode === "fallback" && (
        <Notice>
          <strong>Live job sources are unavailable right now</strong>
          {failed.length ? ` (${failed.map((s) => s.name).join(", ")} could not be reached)` : ""}. Only DEMO vacancies are shown.
        </Notice>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">{firstName ? `Good to see you, ${firstName}` : "Welcome"}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {strong.length} strong match{strong.length === 1 ? "" : "es"} among {catalogue.items.length} open jobs
            {catalogue.lastUpdated ? ` · searched ${formatAgo(catalogue.lastUpdated, now)}, automatically about hourly` : ""}
          </p>
        </div>
        <RunSearchButton demo={ctx.mode === "demo"} />
      </div>

      <HomeBoard newJobs={fresh} bestJobs={best} needsSetup={needsSetup} today={now.toISOString().slice(0, 10)} />
    </div>
  );
}
