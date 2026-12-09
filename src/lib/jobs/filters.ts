import type { EmploymentType, Job, RemoteType, Seniority } from "./types";
import { EMPLOYMENT_LABELS, REMOTE_LABELS, SENIORITY_LABELS } from "./labels";

/**
 * Everything the user can filter by. These come from the page URL
 * (e.g. /?q=audit&country=AE&remote=hybrid), so every search can be
 * bookmarked and shared.
 */
export interface JobFilters {
  q: string;
  country: string;
  remote: RemoteType | "";
  employment: EmploymentType | "";
  seniority: Seniority | "";
  industry: string;
  salaryOnly: boolean;
  sort: "newest" | "closing_soon";
}

export const EMPTY_FILTERS: JobFilters = {
  q: "",
  country: "",
  remote: "",
  employment: "",
  seniority: "",
  industry: "",
  salaryOnly: false,
  sort: "newest",
};

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

/** Only accept values we know about. Anything else is ignored (treated as "any"). */
function oneOf<T extends string>(value: string, allowed: Record<T, unknown>): T | "" {
  return Object.prototype.hasOwnProperty.call(allowed, value) ? (value as T) : "";
}

/** Turn raw URL parameters into a safe, typed JobFilters object. */
export function parseFilters(params: RawParams): JobFilters {
  const sort = first(params.sort);
  return {
    q: first(params.q).trim().slice(0, 100),
    country: first(params.country).trim().toUpperCase().slice(0, 2),
    remote: oneOf(first(params.remote), REMOTE_LABELS),
    employment: oneOf(first(params.employment), EMPLOYMENT_LABELS),
    seniority: oneOf(first(params.seniority), SENIORITY_LABELS),
    industry: first(params.industry).trim().slice(0, 100),
    salaryOnly: first(params.salary) === "1",
    sort: sort === "closing_soon" ? "closing_soon" : "newest",
  };
}

/** A vacancy is expired when its closing date is in the past. Unknown expiry = still open. */
export function isExpired(job: Job, now: Date = new Date()): boolean {
  return job.expiresAt !== undefined && new Date(job.expiresAt).getTime() < now.getTime();
}

/** Keyword search: every word typed must appear somewhere in the job. */
function matchesKeywords(job: Job, q: string): boolean {
  if (!q) return true;
  const haystack = [job.title, job.company, job.industry, job.description, job.location.city ?? "", job.location.region ?? "", ...job.skills]
    .join(" ")
    .toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}

export function filterJobs(jobs: Job[], f: JobFilters, now: Date = new Date()): Job[] {
  const result = jobs.filter(
    (job) =>
      !isExpired(job, now) &&
      matchesKeywords(job, f.q) &&
      (!f.country || job.location.countryCode === f.country) &&
      (!f.remote || job.remoteType === f.remote) &&
      (!f.employment || job.employmentType === f.employment) &&
      (!f.seniority || job.seniority === f.seniority) &&
      (!f.industry || job.industry === f.industry) &&
      (!f.salaryOnly || job.salary !== undefined),
  );
  return sortJobs(result, f.sort);
}

export function sortJobs(jobs: Job[], sort: JobFilters["sort"]): Job[] {
  const copy = [...jobs];
  if (sort === "closing_soon") {
    // Jobs with a known closing date first (soonest first); unknown dates last.
    const t = (j: Job) => (j.expiresAt ? new Date(j.expiresAt).getTime() : Number.POSITIVE_INFINITY);
    return copy.sort((a, b) => t(a) - t(b));
  }
  return copy.sort((a, b) => new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime());
}

/** The distinct values present in the data, used to build the filter dropdowns. */
export function getFacets(jobs: Job[]) {
  const countries = [...new Set(jobs.map((j) => j.location.countryCode).filter((c): c is string => Boolean(c)))].sort();
  const industries = [...new Set(jobs.map((j) => j.industry))].sort();
  return { countries, industries };
}

export function hasActiveFilters(f: JobFilters): boolean {
  return (
    f.q !== "" ||
    f.country !== "" ||
    f.remote !== "" ||
    f.employment !== "" ||
    f.seniority !== "" ||
    f.industry !== "" ||
    f.salaryOnly
  );
}
