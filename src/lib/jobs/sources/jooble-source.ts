import type { Job } from "../types";
import type { JobSource } from "./types";
import { htmlToText, inferSeniorityFromTitle, isoDate, employmentFromText, remoteFromText, safeUrl } from "./normalise";
import { gulfLocation } from "./gulf";

/**
 * Jooble — job search API with country sites for the UAE, Qatar, Saudi Arabia,
 * Kuwait, Bahrain and Oman. Free key: request one at https://jooble.org/api/about,
 * then add it in Vercel as JOOBLE_API_KEY (switch "Sensitive" on).
 *
 * Built from Jooble's published API format; not yet confirmed against a real
 * response (our development workspace cannot reach jooble.org). The first live
 * import shows on /api/status whether it works.
 *
 * Terms: show Jooble as the source and send users to the link Jooble gives.
 * Jooble's salary field is free text, so we never turn it into numbers.
 */

export interface JoobleJob {
  id?: string | number;
  title?: string;
  location?: string;
  snippet?: string;
  salary?: string;
  source?: string;
  type?: string;
  link?: string;
  company?: string;
  updated?: string;
}

const GULF_PLACES: Record<string, string> = {
  AE: "United Arab Emirates",
  QA: "Qatar",
  SA: "Saudi Arabia",
  KW: "Kuwait",
  BH: "Bahrain",
  OM: "Oman",
};

export function mapJoobleJob(r: JoobleJob, searchedCountry: string): Job | undefined {
  const title = htmlToText(r.title);
  const url = safeUrl(r.link);
  const postedAt = isoDate(r.updated);
  if (r.id === undefined || r.id === null || !title || !url || !postedAt) return undefined;
  // Prefer the job's own location; fall back to the country we searched in.
  const location = gulfLocation(r.location) ?? { countryCode: searchedCountry, region: htmlToText(r.location) || undefined };
  const salaryText = htmlToText(r.salary);
  const snippet = htmlToText(r.snippet);
  return {
    id: `jooble:${r.id}`,
    sourceId: "jooble",
    sourceName: "Jooble",
    sourceJobId: String(r.id),
    title,
    company: htmlToText(r.company) || "Company not disclosed",
    location,
    remoteType: remoteFromText(r.type, title),
    employmentType: employmentFromText(r.type),
    seniority: inferSeniorityFromTitle(title),
    industry: "Other",
    description: salaryText ? `${snippet}\n\nSalary as listed: ${salaryText}` : snippet,
    descriptionIsExcerpt: true, // Jooble's API returns a short snippet only.
    skills: [],
    postedAt,
    applyUrl: url,
  };
}

function settings() {
  const countries = (process.env.JOOBLE_COUNTRIES ?? "AE,QA,SA")
    .split(",")
    .map((c) => c.trim().toUpperCase())
    .filter((c) => c in GULF_PLACES)
    .slice(0, 6);
  const keywords = (process.env.JOB_KEYWORDS ?? "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean)
    .slice(0, 3);
  return { countries, keywords: keywords.length ? keywords : [""] };
}

export const joobleSource: JobSource = {
  id: "jooble",
  name: "Jooble",
  homepage: "https://jooble.org",
  licence: {
    kind: "official_api",
    termsUrl: "https://jooble.org/api/about",
    notes: "Free API key on request. Show Jooble as the source and use the links it provides.",
  },
  isEnabled: () => Boolean(process.env.JOOBLE_API_KEY),
  async fetchJobs(): Promise<Job[]> {
    const { countries, keywords } = settings();
    const root = (process.env.JOOBLE_API_URL || "https://jooble.org/api").replace(/\/$/, ""); // override only for testing
    const jobs: Job[] = [];
    for (const country of countries) {
      for (const keywordsText of keywords) {
        const res = await fetch(`${root}/${encodeURIComponent(process.env.JOOBLE_API_KEY ?? "")}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ keywords: keywordsText, location: GULF_PLACES[country], page: "1", ResultOnPage: "50" }),
          signal: AbortSignal.timeout(15_000),
        });
        // Never include the key (part of the address) in error messages.
        if (!res.ok) throw new Error(`HTTP ${res.status} from Jooble${res.status === 403 || res.status === 401 ? " (check JOOBLE_API_KEY)" : ""}`);
        const data = (await res.json()) as { jobs?: unknown };
        if (!Array.isArray(data.jobs)) throw new Error("Unexpected response from Jooble (no jobs list)");
        for (const r of data.jobs) {
          const job = mapJoobleJob(r as JoobleJob, country);
          if (job) jobs.push(job);
        }
      }
    }
    return jobs;
  },
};
