import type { EmploymentType, Job } from "../types";
import type { JobSource } from "./types";
import { CURRENCY_BY_COUNTRY, fetchJson, htmlToText, inferSeniorityFromTitle, isoDate, positiveNumber, safeUrl } from "./normalise";

/**
 * Adzuna — official job search API covering about 19 countries.
 * Get a free key at https://developer.adzuna.com/ and put it in .env.local:
 *   ADZUNA_APP_ID=...   ADZUNA_APP_KEY=...
 *
 * Terms: attribution to Adzuna is required. We show "via Adzuna" on every job.
 * Adzuna marks salaries it has predicted (salary_is_predicted = "1"): we label those as estimates.
 *
 * Adzuna does not cover the Gulf countries. Coverage there needs another source later.
 */

/** Fields we read from an Adzuna result. All optional: outside data is never trusted. */
export interface AdzunaResult {
  id?: string | number;
  title?: string;
  description?: string;
  created?: string;
  redirect_url?: string;
  company?: { display_name?: string };
  location?: { display_name?: string; area?: string[] };
  category?: { label?: string };
  salary_min?: number | string;
  salary_max?: number | string;
  salary_is_predicted?: string | number;
  contract_time?: string;
  contract_type?: string;
}

export const ADZUNA_COUNTRIES = ["gb", "us", "au", "at", "be", "br", "ca", "ch", "de", "es", "fr", "in", "it", "mx", "nl", "nz", "pl", "sg", "za"];

function employmentType(r: AdzunaResult): EmploymentType {
  if (r.contract_type === "contract") return "contract";
  if (r.contract_time === "part_time") return "part_time";
  if (r.contract_time === "full_time") return "full_time";
  return "unspecified";
}

export function mapAdzunaResult(r: AdzunaResult, country: string): Job | undefined {
  const cc = country.toUpperCase();
  const url = safeUrl(r.redirect_url);
  const postedAt = isoDate(r.created);
  const title = htmlToText(r.title);
  if (r.id === undefined || !url || !postedAt || !title) return undefined;

  const min = positiveNumber(r.salary_min);
  const max = positiveNumber(r.salary_max);
  const currency = CURRENCY_BY_COUNTRY[cc];
  const predicted = String(r.salary_is_predicted ?? "0") === "1";

  // area is e.g. ["UK", "London", "Central London"]. With only one entry, the location is the whole country.
  const city = (r.location?.area?.length ?? 0) > 1 ? r.location?.display_name?.split(",")[0]?.trim() : undefined;
  const description = htmlToText(r.description);

  return {
    id: `adzuna:${country}:${r.id}`,
    sourceId: "adzuna",
    sourceName: "Adzuna",
    sourceJobId: `${country}:${r.id}`,
    title,
    company: htmlToText(r.company?.display_name) || "Company not disclosed",
    location: { countryCode: cc, city: city || undefined },
    remoteType: /\bremote\b/i.test(title) ? "remote" : /\bhybrid\b/i.test(title) ? "hybrid" : "unspecified",
    employmentType: employmentType(r),
    seniority: inferSeniorityFromTitle(title),
    industry: (r.category?.label ?? "Other").replace(/\s+Jobs$/i, "") || "Other",
    description,
    descriptionIsExcerpt: true, // Adzuna's API returns a shortened description.
    skills: [],
    salary:
      (min || max) && currency
        ? { min, max, currency, period: "year", isPublishedByEmployer: !predicted }
        : undefined,
    postedAt,
    applyUrl: url,
  };
}

function settings() {
  const countries = (process.env.ADZUNA_COUNTRIES ?? "gb,us,sg,in")
    .split(",")
    .map((c) => c.trim().toLowerCase())
    .filter((c) => ADZUNA_COUNTRIES.includes(c))
    .slice(0, 6);
  const keywords = (process.env.JOB_KEYWORDS ?? "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean)
    .slice(0, 3);
  return { countries, keywords: keywords.length ? keywords : [undefined] };
}

export const adzunaSource: JobSource = {
  id: "adzuna",
  name: "Adzuna",
  homepage: "https://www.adzuna.com",
  licence: {
    kind: "official_api",
    termsUrl: "https://developer.adzuna.com/docs/terms_of_service",
    notes: "Free API key required. Attribution required. Check rate limits for your key.",
  },
  isEnabled: () => Boolean(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY),
  async fetchJobs(): Promise<Job[]> {
    const { countries, keywords } = settings();
    const jobs: Job[] = [];
    for (const country of countries) {
      for (const what of keywords) {
        const url = new URL(`https://api.adzuna.com/v1/api/jobs/${country}/search/1`);
        url.searchParams.set("app_id", process.env.ADZUNA_APP_ID ?? "");
        url.searchParams.set("app_key", process.env.ADZUNA_APP_KEY ?? "");
        url.searchParams.set("results_per_page", "50");
        url.searchParams.set("max_days_old", "30");
        url.searchParams.set("sort_by", "date");
        if (what) url.searchParams.set("what", what);
        const data = (await fetchJson(url.toString())) as { results?: unknown };
        if (!Array.isArray(data.results)) throw new Error("Unexpected response from Adzuna (no results list)");
        for (const r of data.results) {
          const job = mapAdzunaResult(r as AdzunaResult, country);
          if (job) jobs.push(job);
        }
      }
    }
    return jobs;
  },
};
