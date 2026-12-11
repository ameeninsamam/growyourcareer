import Link from "next/link";
import { SORT_LABELS, type JobFilters } from "@/lib/jobs/filters";
import { EMPLOYMENT_LABELS, REMOTE_LABELS, SENIORITY_LABELS, countryName } from "@/lib/jobs/labels";

/**
 * A plain HTML form that submits with GET, so the filters end up in the URL.
 * This needs no JavaScript to work, which keeps it simple and reliable.
 */
export function FilterPanel({
  filters,
  countries,
  industries,
}: {
  filters: JobFilters;
  countries: string[];
  industries: string[];
}) {
  const field = "mt-1 block w-full rounded-lg border border-slate-300 bg-surface px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20";
  const label = "block text-xs font-medium uppercase tracking-wide text-slate-500";

  return (
    <form method="get" action="/jobs" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" role="search" aria-label="Filter jobs">
      {filters.fit !== "strong" && <input type="hidden" name="fit" value={filters.fit} />}
      <div>
        <label htmlFor="q" className={label}>Keywords</label>
        <input id="q" name="q" type="search" defaultValue={filters.q} placeholder="e.g. internal audit, SQL" className={field} />
      </div>

      <div>
        <label htmlFor="company" className={label}>Company</label>
        <input id="company" name="company" type="search" defaultValue={filters.company} placeholder="Any company" className={field} />
      </div>

      <div>
        <label htmlFor="country" className={label}>Country</label>
        <select id="country" name="country" defaultValue={filters.country} className={field}>
          <option value="">All countries</option>
          {countries.map((c) => (
            <option key={c} value={c}>{countryName(c)}</option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="remote" className={label}>Work arrangement</label>
        <select id="remote" name="remote" defaultValue={filters.remote} className={field}>
          <option value="">Any</option>
          {Object.entries(REMOTE_LABELS).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="seniority" className={label}>Experience level</label>
        <select id="seniority" name="seniority" defaultValue={filters.seniority} className={field}>
          <option value="">Any</option>
          {Object.entries(SENIORITY_LABELS).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="employment" className={label}>Employment type</label>
        <select id="employment" name="employment" defaultValue={filters.employment} className={field}>
          <option value="">Any</option>
          {Object.entries(EMPLOYMENT_LABELS).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="industry" className={label}>Industry</label>
        <select id="industry" name="industry" defaultValue={filters.industry} className={field}>
          <option value="">All industries</option>
          {industries.map((i) => (
            <option key={i} value={i}>{i}</option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="posted" className={label}>Date posted</label>
        <select id="posted" name="posted" defaultValue={String(filters.postedWithin)} className={field}>
          <option value="0">Any time</option>
          <option value="1">Last 24 hours</option>
          <option value="3">Last 3 days</option>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
        </select>
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" name="visa" value="1" defaultChecked={filters.visa} className="h-4 w-4 rounded border-slate-300 text-indigo-600" />
        <span>
          Mentions visa sponsorship
          <span className="block text-[11px] text-slate-400">Only adverts that say sponsorship is available</span>
        </span>
      </label>

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" name="salary" value="1" defaultChecked={filters.salaryOnly} className="h-4 w-4 rounded border-slate-300 text-indigo-600" />
        Only jobs that show a salary
      </label>

      <div>
        <label htmlFor="sort" className={label}>Sort by</label>
        <select id="sort" name="sort" defaultValue={filters.sort} className={field}>
          {Object.entries(SORT_LABELS).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      </div>

      <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
        <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40">
          Apply filters
        </button>
        <Link href="/jobs" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
          Clear
        </Link>
      </div>
    </form>
  );
}
