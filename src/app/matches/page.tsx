import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown, LayoutGrid, List } from "lucide-react";
import { JobCard } from "@/components/job-card";
import { JobActions } from "@/components/jobs/job-actions";
import { HideIfMarked } from "@/components/jobs/hide-if-marked";
import { MatchAnalysis } from "@/components/jobs/match-analysis";
import { Card, cn, DemoBadge, EmptyState, PageHeader, ScorePill } from "@/components/ui";
import { formatClosing, formatPosted, formatSalary } from "@/lib/format";
import { annualSalary } from "@/lib/jobs/filters";
import { formatPlace } from "@/lib/jobs/labels";
import { getNow, getScoredJobs, type ScoredJob } from "@/lib/workspace/server";
import { snapshotOf } from "@/lib/workspace/snapshot";

export const metadata: Metadata = { title: "Top Matches — Grow Your Career" };

const VIEWS = {
  best: "Highest match",
  priority: "Worth prioritising",
  new: "New opportunities",
  closing: "Closing soon",
  recent: "Recently discovered",
} as const;
type View = keyof typeof VIEWS;

const SORTS = { match: "Match", salary: "Salary", posted: "Date posted", location: "Location", closing: "Closing date" } as const;
type Sort = keyof typeof SORTS;

const PAGE_SIZE = 25;
const DAY = 86_400_000;

function pick<T extends string>(v: unknown, allowed: Record<T, unknown>, fallback: T): T {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(allowed, v) ? (v as T) : fallback;
}

function selectView(items: ScoredJob[], view: View, now: Date): ScoredJob[] {
  const t = now.getTime();
  switch (view) {
    case "priority":
      return items.filter((i) => i.match.band === "strong" || (i.match.band === "potential" && i.match.score >= 70 && i.match.concerns.length === 0));
    case "new":
      return items.filter((i) => t - new Date(i.job.postedAt).getTime() <= 3 * DAY && i.match.score >= 50);
    case "closing":
      return items.filter((i) => i.job.expiresAt && new Date(i.job.expiresAt).getTime() - t <= 14 * DAY);
    default:
      return items;
  }
}

function sortItems(items: ScoredJob[], sort: Sort): ScoredJob[] {
  const s = [...items];
  const byScore = (a: ScoredJob, b: ScoredJob) => b.match.score - a.match.score;
  switch (sort) {
    case "salary":
      return s.sort((a, b) => annualSalary(b.job) - annualSalary(a.job) || byScore(a, b));
    case "posted":
      return s.sort((a, b) => b.job.postedAt.localeCompare(a.job.postedAt));
    case "location":
      return s.sort((a, b) => formatPlace(a.job.location).localeCompare(formatPlace(b.job.location)) || byScore(a, b));
    case "closing":
      return s.sort((a, b) => (a.job.expiresAt ?? "9999").localeCompare(b.job.expiresAt ?? "9999") || byScore(a, b));
    default:
      return s.sort(byScore);
  }
}

export default async function TopMatches({ searchParams }: PageProps<"/matches">) {
  const params = await searchParams;
  const view = pick<View>(params.view, VIEWS, "best");
  const defaultSort: Sort = view === "closing" ? "closing" : view === "recent" ? "posted" : "match";
  const sort = pick<Sort>(params.sort, SORTS, defaultSort);
  const layout = params.layout === "cards" ? "cards" : "table";
  const pageNo = Math.max(1, Number.parseInt(String(params.page ?? "1"), 10) || 1);

  const [now, catalogue] = await Promise.all([getNow(), getScoredJobs()]);
  const results = sortItems(selectView(catalogue.items, view, now), sort);
  const pages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const page = Math.min(pageNo, pages);
  const shown = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const href = (o: Partial<{ view: View; sort: Sort; layout: string; page: number }>) => {
    const q = new URLSearchParams();
    const v = o.view ?? view;
    if (v !== "best") q.set("view", v);
    const s = o.sort ?? (o.view ? undefined : sort);
    if (s && s !== (v === "closing" ? "closing" : v === "recent" ? "posted" : "match")) q.set("sort", s);
    const l = o.layout ?? layout;
    if (l !== "table") q.set("layout", l);
    if (o.page && o.page > 1) q.set("page", String(o.page));
    const str = q.toString();
    return `/matches${str ? `?${str}` : ""}`;
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHeader
        title="Top Matches"
        description="Every open vacancy ranked by estimated fit with your profile. Open a row to see the full explanation."
        actions={
          <div className="inline-flex rounded-lg border border-slate-200 bg-surface p-0.5" role="group" aria-label="Layout">
            <Link href={href({ layout: "table", page })} aria-current={layout === "table" ? "true" : undefined} className={cn("inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs", layout === "table" ? "bg-slate-100 font-medium text-slate-900" : "text-slate-500 hover:text-slate-800")}>
              <List className="h-3.5 w-3.5" /> List
            </Link>
            <Link href={href({ layout: "cards", page })} aria-current={layout === "cards" ? "true" : undefined} className={cn("inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs", layout === "cards" ? "bg-slate-100 font-medium text-slate-900" : "text-slate-500 hover:text-slate-800")}>
              <LayoutGrid className="h-3.5 w-3.5" /> Cards
            </Link>
          </div>
        }
      />

      <nav className="-mx-1 mb-3 flex gap-1 overflow-x-auto border-b border-slate-200 px-1" aria-label="Views">
        {(Object.keys(VIEWS) as View[]).map((v) => {
          const n = selectView(catalogue.items, v, now).length;
          return (
            <Link
              key={v}
              href={href({ view: v })}
              aria-current={view === v ? "page" : undefined}
              className={cn("-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm", view === v ? "border-indigo-600 font-medium text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800")}
            >
              {VIEWS[v]} <span className="ml-1 text-xs tabular-nums text-slate-400">{n}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mb-4 flex flex-wrap items-center gap-1 text-xs">
        <span className="mr-1 text-slate-500">Sort by</span>
        {(Object.keys(SORTS) as Sort[]).map((s) => (
          <Link key={s} href={href({ sort: s })} aria-current={sort === s ? "true" : undefined} className={cn("rounded-md px-2.5 py-1", sort === s ? "bg-slate-200/70 font-medium text-slate-900" : "text-slate-500 hover:bg-slate-100 hover:text-slate-800")}>
            {SORTS[s]}
          </Link>
        ))}
      </div>

      {shown.length === 0 ? (
        <EmptyState title="Nothing in this view right now.">
          {view === "closing" ? "Few sources publish closing dates, so this list is often short." : "Try another view, or broaden your profile's target roles."}
        </EmptyState>
      ) : layout === "cards" ? (
        <ul className="grid gap-3 lg:grid-cols-2">
          {shown.map(({ job, match }) => (
            <HideIfMarked key={job.id} jobId={job.id}>
              <li>
                <JobCard job={job} match={match} now={now} />
              </li>
            </HideIfMarked>
          ))}
        </ul>
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,1fr)_160px_140px_100px_64px] gap-4 border-b border-slate-100 bg-slate-50/70 px-5 py-2 text-[11px] font-medium uppercase tracking-wide text-slate-500 md:grid">
            <span>Vacancy</span>
            <span>Location</span>
            <span>Salary</span>
            <span>Posted</span>
            <span className="text-right">Match</span>
          </div>
          <ul className="divide-y divide-slate-100">
            {shown.map(({ job, match }, idx) => {
              const closing = formatClosing(job.expiresAt, now);
              return (
                <HideIfMarked key={job.id} jobId={job.id}>
                  <li>
                    <details className="group">
                      <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_64px] items-center gap-4 px-5 py-3 hover:bg-slate-50/60 md:grid-cols-[minmax(0,1fr)_160px_140px_100px_64px] [&::-webkit-details-marker]:hidden">
                        <span className="min-w-0">
                          <span className="flex items-center gap-2">
                            <span className="w-5 shrink-0 text-xs tabular-nums text-slate-400">{(page - 1) * PAGE_SIZE + idx + 1}</span>
                            <span className="truncate text-sm font-medium text-slate-900">{job.title}</span>
                            {job.sourceId === "sample" && <DemoBadge />}
                            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
                          </span>
                          <span className="mt-0.5 block truncate pl-7 text-xs text-slate-500">
                            {job.company} · via {job.sourceName}
                            {closing ? ` · ${closing}` : ""}
                            <span className="md:hidden"> · {formatPlace(job.location)}</span>
                          </span>
                        </span>
                        <span className="hidden truncate text-xs text-slate-600 md:block">{formatPlace(job.location)}</span>
                        <span className="hidden truncate text-xs text-slate-600 md:block">{job.salary ? formatSalary(job.salary) : <span className="text-slate-400">Not disclosed</span>}</span>
                        <span className="hidden text-xs text-slate-500 md:block">{formatPosted(job.postedAt, now)}</span>
                        <span className="flex justify-end">
                          <ScorePill score={match.score} band={match.band} size="sm" />
                        </span>
                      </summary>
                      <div className="space-y-4 border-t border-slate-100 bg-slate-50/40 px-5 py-5">
                        <JobActions job={snapshotOf(job, match)} />
                        <MatchAnalysis match={match} compact />
                        <Link href={`/jobs/${encodeURIComponent(job.id)}`} className="inline-block text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                          View the full vacancy →
                        </Link>
                      </div>
                    </details>
                  </li>
                </HideIfMarked>
              );
            })}
          </ul>
        </Card>
      )}

      {pages > 1 && (
        <nav className="mt-6 flex items-center justify-between text-sm" aria-label="Pages">
          {page > 1 ? (
            <Link href={href({ page: page - 1 })} className="rounded-lg border border-slate-200 bg-surface px-3 py-1.5 text-slate-700 hover:bg-slate-50">
              ← Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-slate-500">
            Page {page} of {pages}
          </span>
          {page < pages ? (
            <Link href={href({ page: page + 1 })} className="rounded-lg border border-slate-200 bg-surface px-3 py-1.5 text-slate-700 hover:bg-slate-50">
              Next →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
      <p className="mt-6 text-xs text-slate-400">
        Scores are estimates of fit based on the text of each advert and your profile. They never predict whether you will be hired, and a low score
        doesn&apos;t mean you shouldn&apos;t apply.
      </p>
    </div>
  );
}
