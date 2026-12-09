import type { EmploymentType, Job, Salary, Seniority } from "../types";
import type { JobSource } from "./types";
import { countryCodeFromName } from "../labels";
import { fetchJson, htmlToText, inferSeniorityFromTitle, isoDate, positiveNumber, safeUrl } from "./normalise";

/**
 * Jobicy — free public API of remote jobs.
 * Docs: https://github.com/Jobicy/remote-jobs-api
 *
 * Terms we follow (from their documentation):
 *  - Keep Jobicy as the original source and preserve the Jobicy URL  → we show "via Jobicy" and link to their URL.
 *  - Do not poll more often than once per hour                        → service.ts caches each source for 1 hour.
 *  - Do not present their listings as our own original postings        → attribution on every card.
 */

const BASE = "https://jobicy.com/api/jobs";

/** The fields we read from a Jobicy job. Everything is optional: never trust outside data. */
export interface JobicyJob {
  id?: number | string;
  url?: string;
  jobTitle?: string;
  companyName?: string;
  jobIndustry?: string[];
  jobTypeSlugs?: string[];
  jobGeo?: string;
  jobLevel?: string;
  jobLevelSlugs?: string[];
  jobExcerpt?: string;
  jobDescription?: string;
  pubDate?: string;
  expiryDate?: string | null;
  salaryMin?: number | string;
  salaryMax?: number | string;
  salaryCurrency?: string;
  salaryPeriod?: string;
}

const TYPE_MAP: Record<string, EmploymentType> = {
  "full-time": "full_time",
  "part-time": "part_time",
  contract: "contract",
  internship: "internship",
};

const LEVEL_MAP: Record<string, Seniority> = {
  "entry-level": "entry",
  junior: "entry",
  midweight: "mid",
  senior: "senior",
  director: "director",
};

function mapPeriod(p: string | undefined): Salary["period"] | undefined {
  const v = (p ?? "").toLowerCase();
  if (["year", "yearly", "annual", "annually", "per year"].includes(v)) return "year";
  if (["month", "monthly", "per month"].includes(v)) return "month";
  if (["hour", "hourly", "per hour"].includes(v)) return "hour";
  return undefined;
}

/** Convert one Jobicy job into our Job shape. Returns undefined if essential fields are missing. */
export function mapJobicyJob(raw: JobicyJob): Job | undefined {
  const url = safeUrl(raw.url);
  const postedAt = isoDate(raw.pubDate);
  const title = htmlToText(raw.jobTitle);
  if (raw.id === undefined || !url || !postedAt || !title) return undefined;

  const geo = (raw.jobGeo ?? "").trim();
  const levelSlug = raw.jobLevelSlugs?.find((s) => LEVEL_MAP[s]);
  const typeSlug = raw.jobTypeSlugs?.find((s) => TYPE_MAP[s]);

  let salary: Salary | undefined;
  const min = positiveNumber(raw.salaryMin);
  const max = positiveNumber(raw.salaryMax);
  const period = mapPeriod(raw.salaryPeriod);
  const currency = raw.salaryCurrency?.trim().toUpperCase();
  if ((min || max) && period && currency && /^[A-Z]{3}$/.test(currency)) {
    salary = { min, max, currency, period, isPublishedByEmployer: true };
  }

  const description = htmlToText(raw.jobDescription) || htmlToText(raw.jobExcerpt);

  return {
    id: `jobicy:${raw.id}`,
    sourceId: "jobicy",
    sourceName: "Jobicy",
    sourceJobId: String(raw.id),
    title,
    company: htmlToText(raw.companyName) || "Company not disclosed",
    location: {
      countryCode: countryCodeFromName(geo),
      region: geo && geo.toLowerCase() !== "anywhere" ? geo : "Anywhere (remote)",
    },
    remoteType: "remote", // Jobicy lists remote jobs only.
    employmentType: typeSlug ? TYPE_MAP[typeSlug] : "unspecified",
    seniority: levelSlug ? LEVEL_MAP[levelSlug] : inferSeniorityFromTitle(title),
    industry: htmlToText(raw.jobIndustry?.[0]) || "Other",
    description,
    descriptionIsExcerpt: !raw.jobDescription,
    skills: [],
    salary,
    postedAt,
    expiresAt: isoDate(raw.expiryDate ?? undefined),
    applyUrl: url,
  };
}

/** Optional keywords, e.g. JOBICY_TAGS="finance,audit". Without it we take the newest remote jobs. */
function tagsFromEnv(): (string | undefined)[] {
  const tags = (process.env.JOBICY_TAGS ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter((t) => t.length >= 2)
    .slice(0, 3);
  return tags.length ? tags : [undefined];
}

export const jobicySource: JobSource = {
  id: "jobicy",
  name: "Jobicy",
  homepage: "https://jobicy.com",
  licence: {
    kind: "public_feed",
    termsUrl: "https://github.com/Jobicy/remote-jobs-api",
    notes: "Free public API. Attribution and original URL required; poll at most once per hour.",
  },
  isEnabled: () => process.env.JOBICY_ENABLED !== "false",
  async fetchJobs(): Promise<Job[]> {
    const jobs: Job[] = [];
    for (const tag of tagsFromEnv()) {
      const url = new URL(process.env.JOBICY_API_URL || BASE); // override only for testing
      url.searchParams.set("count", "100");
      if (tag) url.searchParams.set("tag", tag);
      const data = (await fetchJson(url.toString())) as { jobs?: unknown };
      if (!Array.isArray(data.jobs)) throw new Error("Unexpected response from Jobicy (no jobs list)");
      for (const raw of data.jobs) {
        const job = mapJobicyJob(raw as JobicyJob);
        if (job) jobs.push(job);
      }
    }
    return jobs;
  },
};
