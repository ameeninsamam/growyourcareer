import type { EmploymentType, Job, RemoteType, Seniority } from "./types";
import { EMPLOYMENT_LABELS, REMOTE_LABELS, SENIORITY_LABELS } from "./labels";
import { analyseJob } from "@/lib/matching/requirements";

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
  company: string;
  /** Only jobs posted in the last N days (0 = any time). */
  postedWithin: 0 | 1 | 3 | 7 | 30;
  /** Only adverts that say visa sponsorship is available. */
  visa: boolean;
  sort: "match" | "newest" | "closing_soon" | "salary";
  page: number;
  /** How close a fit to show: strong matches only (default), strong + potential, or everything. */
  fit: "strong" | "good" | "all";
}

export const FIT_LABELS: Record<JobFilters["fit"], string> = { strong: "Strong matches", good: "Strong + potential", all: "All jobs" };
/** Which match bands each fit level shows. Bands (not raw scores) are used, because a high score
 * with a missing required skill is labelled "potential", and the list must agree with the label. */
export const FIT_BANDS: Record<JobFilters["fit"], readonly string[]> = {
  strong: ["strong"],
  good: ["strong", "potential"],
  all: ["strong", "potential", "gap", "unsuitable"],
};

export const SORT_LABELS: Record<JobFilters["sort"], string> = {
  match: "Best match",
  newest: "Newest",
  closing_soon: "Closing soon",
  salary: "Highest salary",
};

export const EMPTY_FILTERS: JobFilters = {
  q: "",
  country: "",
  remote: "",
  employment: "",
  seniority: "",
  industry: "",
  salaryOnly: false,
  company: "",
  postedWithin: 0,
  visa: false,
  sort: "match",
  page: 1,
  fit: "strong",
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
    company: first(params.company).trim().slice(0, 100),
    postedWithin: ([1, 3, 7, 30] as const).find((d) => String(d) === first(params.posted)) ?? 0,
    visa: first(params.visa) === "1",
    sort: sort === "closing_soon" || sort === "newest" || sort === "salary" ? sort : "match",
    page: Math.min(500, Math.max(1, Number.parseInt(first(params.page), 10) || 1)),
    fit: first(params.fit) === "good" || first(params.fit) === "all" ? (first(params.fit) as "good" | "all") : "strong",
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
      (!f.salaryOnly || job.salary !== undefined) &&
      (!f.company || job.company.toLowerCase().includes(f.company.toLowerCase())) &&
      (!f.postedWithin || now.getTime() - new Date(job.postedAt).getTime() <= f.postedWithin * 86_400_000) &&
      (!f.visa || analyseJob(job).offersVisaSponsorship),
  );
  return sortJobs(result, f.sort);
}

/** Yearly salary for sorting (top of the range). Different currencies are not converted. */
export function annualSalary(job: Job): number {
  const s = job.salary;
  const amount = s?.max ?? s?.min;
  if (!s || amount === undefined) return -1;
  return s.period === "year" ? amount : s.period === "month" ? amount * 12 : amount * 2080;
}

/** Sorts by date or salary. Sorting by match score needs the scores, so it happens on the page. */
export function sortJobs(jobs: Job[], sort: JobFilters["sort"]): Job[] {
  const copy = [...jobs];
  if (sort === "salary") return copy.sort((a, b) => annualSalary(b) - annualSalary(a));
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
    f.salaryOnly ||
    f.company !== "" ||
    f.postedWithin !== 0 ||
    f.visa
  );
}

/** Builds a URL query for these filters (only the ones that are set). */
export function filtersToQuery(f: JobFilters, overrides: Partial<JobFilters> = {}): string {
  const v = { ...f, ...overrides };
  const p = new URLSearchParams();
  if (v.q) p.set("q", v.q);
  if (v.country) p.set("country", v.country);
  if (v.remote) p.set("remote", v.remote);
  if (v.employment) p.set("employment", v.employment);
  if (v.seniority) p.set("seniority", v.seniority);
  if (v.industry) p.set("industry", v.industry);
  if (v.salaryOnly) p.set("salary", "1");
  if (v.company) p.set("company", v.company);
  if (v.postedWithin) p.set("posted", String(v.postedWithin));
  if (v.visa) p.set("visa", "1");
  if (v.sort !== "match") p.set("sort", v.sort);
  if (v.page > 1) p.set("page", String(v.page));
  if (v.fit !== "strong") p.set("fit", v.fit);
  const s = p.toString();
  return s ? `?${s}` : "";
}
