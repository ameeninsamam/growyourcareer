import { io } from "next/cache";
import { FilterPanel } from "@/components/filter-panel";
import { JobCard } from "@/components/job-card";
import { StatTile } from "@/components/ui";
import { filterJobs, getFacets, hasActiveFilters, parseFilters } from "@/lib/jobs/filters";
import { getJobCatalogue } from "@/lib/jobs/service";

/** The job dashboard. Runs on the server, so job data never needs a separate API call from the browser. */
export default async function JobsDashboard({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = parseFilters(await searchParams);
  await io(); // tells Next.js the time below must be read fresh for every visitor
  const now = new Date();
  const catalogue = await getJobCatalogue(now);
  const results = filterJobs(catalogue.jobs, filters, now);
  const { countries, industries } = getFacets(catalogue.jobs);

  const usingSampleData = catalogue.sources.some((s) => s.kind === "sample");
  const failedSources = catalogue.sources.filter((s) => !s.ok);
  const remoteCount = catalogue.jobs.filter((j) => j.remoteType === "remote").length;
  const withSalary = catalogue.jobs.filter((j) => j.salary).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-900">Job dashboard</h1>
        <p className="mt-1 text-sm text-slate-600">Search open vacancies across countries, industries and experience levels.</p>
      </div>

      {usingSampleData && (
        <div role="note" className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>Sample data.</strong> These vacancies and companies are fictional, for testing the dashboard. Real job sources are connected in Phase 2.
        </div>
      )}

      {failedSources.length > 0 && (
        <div role="alert" className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Some job sources could not be reached: {failedSources.map((s) => s.name).join(", ")}. Showing results from the others.
        </div>
      )}

      <section aria-label="Summary" className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Open vacancies" value={catalogue.jobs.length} hint={`${catalogue.expiredCount} expired hidden`} />
        <StatTile label="Countries" value={countries.length} />
        <StatTile label="Remote roles" value={remoteCount} />
        <StatTile label="Show a salary" value={withSalary} hint={`of ${catalogue.jobs.length} vacancies`} />
      </section>

      <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <FilterPanel filters={filters} countries={countries} industries={industries} />
          </div>
        </aside>

        <section aria-label="Results">
          <p className="mb-4 text-sm text-slate-600" aria-live="polite">
            <span className="font-semibold text-slate-900">{results.length}</span>{" "}
            {results.length === 1 ? "vacancy" : "vacancies"}
            {hasActiveFilters(filters) ? (results.length === 1 ? " matches your filters" : " match your filters") : ""}
          </p>

          {results.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="font-medium text-slate-900">No vacancies match these filters.</p>
              <p className="mt-1 text-sm text-slate-500">Try removing a filter or using a broader keyword.</p>
            </div>
          ) : (
            <ul className="space-y-4">
              {results.map((job) => (
                <li key={job.id}>
                  <JobCard job={job} now={now} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
