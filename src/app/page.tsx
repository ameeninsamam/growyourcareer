import { io } from "next/cache";
import { FilterPanel } from "@/components/filter-panel";
import { JobCard } from "@/components/job-card";
import { StatTile } from "@/components/ui";
import { formatAgo } from "@/lib/format";
import { filterJobs, getFacets, hasActiveFilters, parseFilters } from "@/lib/jobs/filters";
import { getJobCatalogue } from "@/lib/jobs/service";

/** The job dashboard. Runs on the server, so job data never needs a separate API call from the browser. */
export default async function JobsDashboard({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const filters = parseFilters(params);
  const accountDeleted = params.deleted === "1";
  // Supabase sends people here with ?error_code=... when a sign-in link has expired or was already used.
  const signInFailed = typeof params.error_code === "string" || params.error === "access_denied";
  await io(); // tells Next.js the time below must be read fresh for every visitor
  const now = new Date();
  const catalogue = await getJobCatalogue(now);
  const results = filterJobs(catalogue.jobs, filters, now);
  const { countries, industries } = getFacets(catalogue.jobs);

  const failedSources = catalogue.sources.filter((s) => !s.ok);
  const liveSources = catalogue.sources.filter((s) => s.ok && s.kind !== "sample");
  const remoteCount = catalogue.jobs.filter((j) => j.remoteType === "remote").length;
  const withSalary = catalogue.jobs.filter((j) => j.salary).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-900">Job dashboard</h1>
        <p className="mt-1 text-sm text-slate-600">Search open vacancies across countries, industries and experience levels.</p>
      </div>

      {signInFailed && (
        <div role="alert" className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>That sign-in link didn&apos;t work.</strong> Links work once, expire after an hour, and stop working
          when a newer one is requested.{" "}
          <a href="/login" className="font-medium underline">
            Request a new sign-in link
          </a>
          .
        </div>
      )}
      {accountDeleted && (
        <div role="status" className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Your account, profile and CV files have been permanently deleted.
        </div>
      )}
      {catalogue.mode === "fallback" && (
        <div role="alert" className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>Live job sources are unavailable right now</strong>
          {failedSources.length > 0 ? ` (${failedSources.map((s) => s.name).join(", ")} could not be reached)` : ""}.
          Showing <strong>fictional sample vacancies</strong> instead. Please try again later.
        </div>
      )}
      {catalogue.mode === "sample" && (
        <div role="note" className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>Sample data is switched on.</strong> Vacancies marked “(sample)” are fictional.
        </div>
      )}
      {catalogue.mode === "live" && failedSources.length > 0 && (
        <div role="alert" className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Some job sources could not be reached: {failedSources.map((s) => s.name).join(", ")}. Showing results from the others.
        </div>
      )}

      <section aria-label="Summary" className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile
          label="Open vacancies"
          value={catalogue.jobs.length}
          hint={`${catalogue.expiredCount} expired · ${catalogue.duplicatesRemoved} duplicate${catalogue.duplicatesRemoved === 1 ? "" : "s"} hidden`}
        />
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

          {liveSources.length > 0 && (
            <p className="mt-8 text-xs text-slate-400">
              Jobs provided by{" "}
              {liveSources.map((s, i) => (
                <span key={s.id}>
                  {i > 0 && ", "}
                  {s.homepage ? (
                    <a href={s.homepage} target="_blank" rel="noopener noreferrer" className="underline hover:text-slate-600">
                      {s.name}
                    </a>
                  ) : (
                    s.name
                  )}
                </span>
              ))}
              . Listings are refreshed about once an hour
              {catalogue.lastUpdated ? ` (last update: ${formatAgo(catalogue.lastUpdated, now)})` : ""}; always check the
              original listing before applying.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
