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
import { filterJobs, filtersToQuery, getFacets, hasActiveFilters, parseFilters, SORT_LABELS } from "@/lib/jobs/filters";
import { getNow, getScoredJobs } from "@/lib/workspace/server";

export const metadata: Metadata = { title: "Discover Jobs — Grow Your Career" };

const PAGE_SIZE = 20;

export default async function DiscoverJobs({ searchParams }: PageProps<"/jobs">) {
  const filters = parseFilters(await searchParams);
  const [now, catalogue, searches] = await Promise.all([getNow(), getScoredJobs(), listSearches()]);
  const byId = new Map(catalogue.items.map((i) => [i.job.id, i]));
  let results = filterJobs(catalogue.items.map((i) => i.job), filters, now);
  if (filters.sort === "match") results = [...results].sort((a, b) => byId.get(b.id)!.match.score - byId.get(a.id)!.match.score);
  const { countries, industries } = getFacets(catalogue.items.map((i) => i.job));

  const pages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const page = Math.min(filters.page, pages);
  const shown = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const failed = catalogue.sources.filter((s) => !s.ok);
  const live = catalogue.sources.filter((s) => s.ok && s.kind !== "sample");
  const activeCount = [filters.q, filters.country, filters.remote, filters.employment, filters.seniority, filters.industry, filters.company, filters.postedWithin, filters.visa, filters.salaryOnly].filter(Boolean).length;
  const currentQuery = filtersToQuery({ ...filters, page: 1 });

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHeader
        title="Discover Jobs"
        description={
          <>
            {catalogue.items.length} open vacancies from {live.length} live source{live.length === 1 ? "" : "s"}
            {catalogue.demoJobCount ? ` and ${catalogue.demoJobCount} DEMO vacancies` : ""}
            {catalogue.lastUpdated ? ` · updated ${formatAgo(catalogue.lastUpdated, now)}` : ""} ·{" "}
            <Link href="/sources" className="underline hover:text-slate-800">
              about our sources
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

      <div className="grid gap-6 lg:grid-cols-[272px_1fr]">
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <FiltersDisclosure activeCount={activeCount}>
            <Card className="space-y-6 p-5">
              <FilterPanel filters={filters} countries={countries} industries={industries} />
              <div className="border-t border-slate-100 pt-5">
                <SavedSearches initial={searches} currentQuery={hasActiveFilters(filters) ? currentQuery : ""} />
              </div>
            </Card>
          </FiltersDisclosure>
        </aside>

        <section aria-label="Results" className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
            <p className="text-slate-600" aria-live="polite">
              <span className="font-semibold text-slate-900">{results.length}</span> {results.length === 1 ? "vacancy" : "vacancies"}
              {hasActiveFilters(filters) ? (results.length === 1 ? " matches your filters" : " match your filters") : ""}
              <HiddenCount ids={results.map((j) => j.id)} />
            </p>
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

          {shown.length === 0 ? (
            <EmptyState title="No vacancies match these filters." action={<Link href="/jobs" className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">Clear all filters</Link>}>
              Try removing a filter or using a broader keyword.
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
    </div>
  );
}
