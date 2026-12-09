/**
 * The core data model for a job vacancy.
 *
 * Every job source (sample data today, real APIs in Phase 2) must convert its
 * own format into this shape. Keeping ONE shared shape means the dashboard,
 * the matching engine (Phase 5) and the Resume Studio (Phase 6) never need to
 * know where a job came from.
 */

/** "unspecified" = the source did not say. We never guess and present it as fact. */
export type RemoteType = "onsite" | "hybrid" | "remote" | "unspecified";

export type EmploymentType =
  | "full_time"
  | "part_time"
  | "contract"
  | "temporary"
  | "internship"
  | "unspecified";

export type Seniority =
  | "entry"
  | "mid"
  | "senior"
  | "manager"
  | "director"
  | "executive"
  | "unspecified";

export type SalaryPeriod = "year" | "month" | "hour";

export interface Salary {
  min?: number;
  max?: number;
  /** ISO 4217 currency code, e.g. "AED", "QAR", "USD", "GBP". */
  currency: string;
  period: SalaryPeriod;
  /**
   * true  = the employer/source published this figure.
   * false = it is an estimate (e.g. from a benchmark).
   * We must always show users which one they are looking at.
   */
  isPublishedByEmployer: boolean;
}

export interface JobLocation {
  /** ISO 3166-1 alpha-2 country code, e.g. "AE", "QA", "GB". Missing for multi-country or worldwide roles. */
  countryCode?: string;
  city?: string;
  /** Free-text area as the source gave it, e.g. "Anywhere", "Europe", "USA, Canada". */
  region?: string;
}

export interface Job {
  /** Our internal id: "<sourceId>:<sourceJobId>". Unique across all sources. */
  id: string;
  /** Which connector supplied this job (e.g. "sample", "adzuna"). */
  sourceId: string;
  /** Display name of the source. Shown on every job: most sources require attribution. */
  sourceName: string;
  /** The job's id inside the original source. */
  sourceJobId: string;

  title: string;
  company: string;
  location: JobLocation;
  remoteType: RemoteType;
  employmentType: EmploymentType;
  seniority: Seniority;
  industry: string;

  /** Plain-text description (HTML is always converted to text first). */
  description: string;
  /** true when the source only provides a shortened description. */
  descriptionIsExcerpt?: boolean;
  /** Skills mentioned in the vacancy (used for matching in Phase 5). */
  skills: string[];

  salary?: Salary;

  /** ISO date-time string. */
  postedAt: string;
  /** ISO date-time string. Missing = unknown expiry. */
  expiresAt?: string;

  /** Where the candidate applies. We never submit applications automatically. */
  applyUrl: string;

  /** Filled in by duplicate detection: the same vacancy found on other sources. */
  alsoListedOn?: { sourceName: string; url: string }[];
}
