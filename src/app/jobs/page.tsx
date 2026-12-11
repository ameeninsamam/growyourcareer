import type { Metadata } from "next";
import Link from "next/link";
import { FilterPanel } from "@/components/filter-panel";
import { FiltersDisclosure } from "@/components/filters-disclosure";
import { JobCard } from "@/components/job-card";
import { HiddenCount, HideIfMarked } from "@/components/jobs/hide-if-marked";
import { SavedSearches } from "@/components/jobs/saved-searches";
import { Card, cn, EmptyState, Notice, PageHeader } from "@/components/ui";
import { listSearches } from "@/app/actions/searches";
import { formatAgo } from "@/lib/format";
import { filterJobs, filtersToQuery, FIT_LABELS, FIT_BANDS, getFacets, hasActiveFilters, parseFilters, SORT_LABELS, type JobFilters } from "@/lib/jobs/filters";
import { getNow, getProfileContext, getScoredJobs } from "@/lib/workspace/server";

export const metadata: Metadata = { title: "Discover — Grow Your Career" };

const PAGE_SIZE = 20;

function resultNoun(fit: JobFilters["fit"], n: number) {
  const one = n === 1;
  if (fit === "all") return one ? "vacancy" : "vacancies";
  return fit === "strong" ? (one ? "strong match" : "strong matches") : one ? "strong or potential match" : "strong or potential matches";
}

export default async function DiscoverJobs({ searchParams }: PageProps<"/jobs">) {
  const filters = parseFilters(await searchParams);
  const [now, catalogue, searches, ctx] = await Promise.all([getNow(), getScoredJobs(), listSearches(), getProfileContext()]);
  const byId = new Map(catalogue.items.map((i) => [i.job.id, i]));
  let filtered = filterJobs(catalogue.items.map((i) => i.job), filters, now);
  if (filters.sort === "match") filtered = [...filtered].sort((a, b) => byId.get(b.id)!.match.score - byId.get(a.id)!.match.score);
  const { countries, industries } = getFacets(catalogue.items.map((i) => i.job));

  // How many jobs each fit level would show, so expanding is an informed choice.
  const counts = Object.fromEntries((Object.keys(FIT_LABELS) as JobFilters["fit"][]).map((f) => [f, filtered.filter((j) => FIT_BANDS[f].includes(byId.get(j.id)!.match.band)).length])) as Record<JobFilters["fit"], number>;
  const results = filtered.filter((j) => FIT_BANDS[filters.fit].includes(byId.get(j.id)!.match.band));
  const nextFit: JobFilters["fit"] | null = filters.fit === "strong" ? "good" : filters.fit === "good" ? "all" : null;

  const pages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const page = Math.min(filters.page, pages);
  const shown = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const failed = catalogue.sources.filter((s) => !s.ok);
  const live = catalogue.sources.filter((s) => s.ok && s.kind !== "sample");
  const activeCount = [filters.q, filters.country, filters.remote, filters.employment, filters.seniority, filters.industry, filters.company, filters.postedWithin, filters.visa, filters.salaryOnly].filter(Boolean).length;
  const currentQuery = filtersToQuery({ ...filters, page: 1 });

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <PageHeader
        title="Discover"
        description={
          <>
            We search {live.length} live source{live.length === 1 ? "" : "s"} automatically, remove duplicates ({catalogue.duplicatesRemoved}) and expired adverts, and score
            every job against {ctx.mode === "demo" ? "the DEMO profile" : "your profile"}
            {catalogue.lastUpdated ? ` · updated ${formatAgo(catalogue.lastUpdated, now)}` : ""} ·{" "}
            <Link href="/sources" className="underline hover:text-slate-800">
              sources
            </Link>
          </>
        }
      />

      {catalogue.mode === "fallback" && (
        <div className="mb-5">
          <Notice>
            <strong>Live job sources are unavailable right now</strong>
            {failed.length ? ` (${failed.map((s) => s.name).join(", ")} could not be reached)` : ""}. Showing fictional DEMO vacancies only.
          </Notice>
        </div>
      )}
      {catalogue.mode === "live" && failed.length > 0 && (
        <div className="mb-5">
          <Notice tone="bad">Some job sources could not be reached: {failed.map((s) => s.name).join(", ")}. Showing results from the others.</Notice>
        </div>
      )}
      {ctx.mode === "live" && !ctx.hasCv && (
        <div className="mb-5">
          <Notice tone="info">
            Scores are rough until we have your CV.{" "}
            <Link href="/welcome" className="font-medium underline">
              Set up in 2 minutes
            </Link>
          </Notice>
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav className="inline-flex rounded-lg border border-slate-200 bg-surface p-0.5 text-sm" aria-label="How close a match">
          {(Object.keys(FIT_LABELS) as JobFilters["fit"][]).map((f) => (
            <Link
              key={f}
              href={`/jobs${filtersToQuery({ ...filters, fit: f, page: 1 })}`}
              aria-current={filters.fit === f ? "true" : undefined}
              className={cn("rounded-md px-3 py-1.5", filters.fit === f ? "bg-slate-900 font-medium text-white dark:bg-slate-100 dark:text-slate-900" : "text-slate-600 hover:text-slate-900")}
            >
              {FIT_LABELS[f]} <span className={cn("tabular-nums", filters.fit === f ? "opacity-70" : "text-slate-400")}>{counts[f]}</span>
            </Link>
          ))}
        </nav>
        <nav className="flex gap-1 text-xs" aria-label="Sort">
          {(Object.keys(SORT_LABELS) as (keyof typeof SORT_LABELS)[]).map((s) => (
            <Link
              key={s}
              href={`/jobs${filtersToQuery({ ...filters, sort: s, page: 1 })}`}
              aria-current={filters.sort === s ? "true" : undefined}
              className={cn("rounded-md px-2.5 py-1", filters.sort === s ? "bg-slate-200/70 font-medium text-slate-900" : "text-slate-500 hover:bg-slate-100 hover:text-slate-800")}
            >
              {SORT_LABELS[s]}
            </Link>
          ))}
        </nav>
      </div>

      <div className="mb-5">
        <FiltersDisclosure activeCount={activeCount} defaultOpen={activeCount > 0}>
          <Card className="space-y-5 p-5">
            <FilterPanel filters={filters} countries={countries} industries={industries} />
            <div className="border-t border-slate-100 pt-4">
              <SavedSearches initial={searches} currentQuery={hasActiveFilters(filters) ? currentQuery : ""} />
            </div>
          </Card>
        </FiltersDisclosure>
      </div>

      <section aria-label="Results" className="min-w-0">
        <p className="mb-3 text-sm text-slate-600" aria-live="polite">
          <span className="font-semibold text-slate-900">{results.length}</span> {resultNoun(filters.fit, results.length)}
          {hasActiveFilters(filters) ? " for your filters" : ""}
          {filters.sort === "match" ? ", best first" : ""}
          <HiddenCount ids={results.map((j) => j.id)} />
        </p>

        {shown.length === 0 ? (
          <EmptyState
            title={filters.fit === "all" ? "No vacancies match these filters." : `No ${filters.fit === "strong" ? "strong" : "strong or potential"} matches right now.`}
            action={
              nextFit && counts[nextFit] > 0 ? (
                <Link href={`/jobs${filtersToQuery({ ...filters, fit: nextFit, page: 1 })}`} className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                  Show {counts[nextFit]} {nextFit === "good" ? "strong + potential matches" : "jobs in total"}
                </Link>
              ) : hasActiveFilters(filters) ? (
                <Link href="/jobs" className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                  Clear all filters
                </Link>
              ) : undefined
            }
          >
            {filters.fit === "strong" ? "We'll keep searching automatically. Meanwhile you can widen the results, or add skills and target titles in your Profile." : "Try removing a filter or using a broader keyword."}
          </EmptyState>
        ) : (
          <ul className="space-y-3">
            {shown.map((job) => (
              <HideIfMarked key={job.id} jobId={job.id}>
                <li>
                  <JobCard job={job} match={byId.get(job.id)!.match} now={now} />
                </li>
              </HideIfMarked>
            ))}
          </ul>
        )}

        {shown.length > 0 && page === pages && nextFit && counts[nextFit] > results.length && (
          <div className="mt-5 rounded-xl border border-dashed border-slate-300 p-4 text-center text-sm text-slate-600">
            That&apos;s every {filters.fit === "strong" ? "strong" : "strong or potential"} match.{" "}
            <Link href={`/jobs${filtersToQuery({ ...filters, fit: nextFit, page: 1 })}`} className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
              Show {counts[nextFit] - results.length} more {nextFit === "good" ? "potential matches" : "jobs"}
            </Link>
          </div>
        )}

        {pages > 1 && (
          <nav className="mt-6 flex items-center justify-between text-sm" aria-label="Pages">
            {page > 1 ? (
              <Link href={`/jobs${filtersToQuery({ ...filters, page: page - 1 })}`} className="rounded-lg border border-slate-200 bg-surface px-3 py-1.5 text-slate-700 hover:bg-slate-50">
                ← Previous
              </Link>
            ) : (
              <span />
            )}
            <span className="text-slate-500">
              Page {page} of {pages}
            </span>
            {page < pages ? (
              <Link href={`/jobs${filtersToQuery({ ...filters, page: page + 1 })}`} className="rounded-lg border border-slate-200 bg-surface px-3 py-1.5 text-slate-700 hover:bg-slate-50">
                Next →
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </section>
    </div>
  );
}
