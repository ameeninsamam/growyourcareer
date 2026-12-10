import Link from "next/link";
import { RunSearchButton } from "@/components/overview/run-search";
import { ApplicationTiles, BestOpportunities, PipelineChart, RecentActivity } from "@/components/overview/widgets";
import { Badge, Card, CardHeader, Notice, StatTile } from "@/components/ui";
import { formatAgo, formatPosted } from "@/lib/format";
import { buildInsights } from "@/lib/insights/insights";
import { EMPLOYMENT_LABELS } from "@/lib/jobs/labels";
import { getNow, getProfileContext, getScoredJobs } from "@/lib/workspace/server";
import { snapshotOf } from "@/lib/workspace/snapshot";

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const fmt = (n: number) => new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 }).format(n);

/** The Overview: what's new, what's worth applying for, and how the search is going. */
export default async function Overview({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const accountDeleted = params.deleted === "1";
  // Supabase sends people here with ?error_code=... when a sign-in link has expired or was already used.
  const signInFailed = typeof params.error_code === "string" || params.error === "access_denied";

  const [now, catalogue, ctx] = await Promise.all([getNow(), getScoredJobs(), getProfileContext()]);
  const items = catalogue.items;
  const ranked = [...items].sort((a, b) => b.match.score - a.match.score);
  const strong = items.filter((i) => i.match.band === "strong").length;
  const dayAgo = now.getTime() - 86_400_000;
  const newToday = items.filter((i) => new Date(i.job.postedAt).getTime() >= dayAgo).length;
  const insights = buildInsights(items, ctx.profile.skills, ctx.cvText);
  const firstName = ctx.mode === "demo" ? "DEMO candidate" : ctx.profile.fullName.split(" ")[0] || "there";
  const failed = catalogue.sources.filter((s) => !s.ok);

  const best = ranked.slice(0, 12).map(({ job, match }) => ({
    ...snapshotOf(job, match),
    employment: job.employmentType !== "unspecified" ? EMPLOYMENT_LABELS[job.employmentType] : undefined,
    posted: formatPosted(job.postedAt, now),
  }));
  const newest = [...items]
    .filter((i) => i.match.band === "strong" || i.match.band === "potential")
    .sort((a, b) => b.job.postedAt.localeCompare(a.job.postedAt))
    .slice(0, 5)
    .map(({ job, match }) => ({ id: job.id, title: job.title, company: job.company, postedAt: job.postedAt, score: match.score }));

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {signInFailed && (
        <Notice>
          <strong>That sign-in link didn&apos;t work.</strong> Links work once, expire after an hour, and stop working when a newer one is
          requested.{" "}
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

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Welcome back, {firstName}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {catalogue.lastUpdated ? `Job sources last searched ${formatAgo(catalogue.lastUpdated, now)}` : "Job sources are searched when the dashboard is opened"}
            {" · "}
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />
              Automatic refresh: about hourly
            </span>{" "}
            ·{" "}
            <Link href="/settings" className="underline hover:text-slate-800">
              automation settings
            </Link>
          </p>
        </div>
        <RunSearchButton demo={ctx.mode === "demo"} />
      </div>

      {ctx.mode === "live" && !ctx.hasCv && (
        <Notice tone="info">
          <strong>Your matches are rough until you upload your CV.</strong>{" "}
          <Link href="/profile" className="font-medium underline">
            Upload your CV and confirm your skills
          </Link>{" "}
          so every score is based on your real experience.
        </Notice>
      )}

      <section aria-label="Key figures" className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        <StatTile label="Jobs discovered" value={items.length} hint={`${catalogue.duplicatesRemoved} duplicates removed`} href="/jobs" />
        <StatTile label="Strong matches" value={strong} hint="Scored 80 or more" href="/matches" />
        <StatTile label="New in last 24h" value={newToday} href="/jobs?posted=1" />
        <ApplicationTiles />
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <BestOpportunities jobs={best} />
          <Card>
            <CardHeader title="Career insights" description={`Based on the ${insights.basis} vacancies that best fit your profile, not on the whole market`} />
            <div className="grid gap-6 p-5 md:grid-cols-2">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Most requested skills</h3>
                {insights.inDemand.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-500">Not enough vacancy detail yet.</p>
                ) : (
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {insights.inDemand.map((s) => (
                      <li key={s.name} className="flex items-center justify-between gap-2">
                        <span className="text-slate-700">{s.name}</span>
                        <span className="flex items-center gap-2 text-xs text-slate-500">
                          {plural(s.count, "job")} {s.youHave ? <Badge tone="good">You have it</Badge> : <Badge>Not in CV</Badge>}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Most common gaps</h3>
                {insights.missing.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-500">No recurring gaps found.</p>
                ) : (
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {insights.missing.map((m) => (
                      <li key={m.name} className="flex items-center justify-between gap-2">
                        <span className="text-slate-700">{m.name}</span>
                        <span className="text-xs text-slate-500">
                          {plural(m.count, "job")}{m.required ? ` · required in ${m.required}` : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Where your matches are</h3>
                {insights.countries.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-500">Most matching jobs are remote with no fixed country.</p>
                ) : (
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {insights.countries.map((c) => (
                      <li key={c.code} className="flex items-center justify-between gap-2">
                        <Link href={`/jobs?country=${c.code}`} className="text-slate-700 hover:underline">
                          {c.name}
                        </Link>
                        <span className="text-xs text-slate-500">
                          {plural(c.count, "job")} · best {c.best}%
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Salary benchmarks</h3>
                {insights.salaries.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-500">
                    Not enough published salaries among your matches to give a reliable figure (we need at least 3 in one currency).
                  </p>
                ) : (
                  <>
                    <ul className="mt-2 space-y-1.5 text-sm">
                      {insights.salaries.map((s) => (
                        <li key={s.currency} className="flex items-center justify-between gap-2">
                          <span className="text-slate-700">
                            {s.currency} {fmt(s.median)} <span className="text-xs text-slate-500">median / year</span>
                          </span>
                          <span className="text-xs text-slate-500">
                            {fmt(s.low)}–{fmt(s.high)} · {plural(s.count, "job")}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 text-[11px] text-slate-400">From salaries published by employers in these adverts. A small sample, not verified market data.</p>
                  </>
                )}
              </div>
            </div>
            {insights.tips.length > 0 && (
              <div className="border-t border-slate-100 p-5">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Suggested improvements to your master CV</h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
                  {insights.tips.map((t, i) => (
                    <li key={i}>{t.text}</li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-slate-500">
                  <Link href="/profile" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                    Update your profile
                  </Link>{" "}
                  or{" "}
                  <Link href="/resume" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                    open Resume Studio
                  </Link>
                  .
                </p>
              </div>
            )}
          </Card>
        </div>
        <div className="space-y-6">
          <PipelineChart />
          <RecentActivity newJobs={newest} now={now.toISOString()} />
        </div>
      </div>
    </div>
  );
}
