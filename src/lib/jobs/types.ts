/**
 * The core data model for a job vacancy.
 *
 * Every job source (sample data today, real APIs in Phase 2) must convert its
 * own format into this shape. Keeping ONE shared shape means the dashboard,
 * the matching engine (Phase 5) and the Resume Studio (Phase 6) never need to
 * know where a job came from.
 */

export type RemoteType = "onsite" | "hybrid" | "remote";

export type EmploymentType =
  | "full_time"
  | "part_time"
  | "contract"
  | "temporary"
  | "internship";

export type Seniority =
  | "entry"
  | "mid"
  | "senior"
  | "manager"
  | "director"
  | "executive";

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
  /** ISO 3166-1 alpha-2 country code, e.g. "AE", "QA", "GB". */
  countryCode: string;
  city?: string;
}

export interface Job {
  /** Our internal id: "<sourceId>:<sourceJobId>". Unique across all sources. */
  id: string;
  /** Which connector supplied this job (e.g. "sample", "adzuna"). */
  sourceId: string;
  /** The job's id inside the original source. */
  sourceJobId: string;

  title: string;
  company: string;
  location: JobLocation;
  remoteType: RemoteType;
  employmentType: EmploymentType;
  seniority: Seniority;
  industry: string;

  /** Plain-text description. */
  description: string;
  /** Skills mentioned in the vacancy (used for matching in Phase 5). */
  skills: string[];

  salary?: Salary;

  /** ISO date-time string. */
  postedAt: string;
  /** ISO date-time string. Missing = unknown expiry. */
  expiresAt?: string;

  /** Where the candidate applies. We never submit applications automatically. */
  applyUrl: string;
}
