import type { Job, Salary, SalaryPeriod } from "../types";
import type { JobSource } from "./types";
import {
  employmentFromText,
  fetchJson,
  htmlToText,
  inferSeniorityFromTitle,
  isoDate,
  positiveNumber,
  remoteFromText,
  safeUrl,
} from "./normalise";
import { gulfLocation } from "./gulf";

/**
 * Employer job boards: Gulf employers' OWN careers pages.
 *
 * Many employers publish their vacancies through a hiring system (Greenhouse,
 * Lever, Ashby, SmartRecruiters, Workable) that offers a public, documented
 * job-board API, made so that the vacancies can be shown on other websites.
 * We read only those public endpoints: no logins, no scraping, nothing that
 * is blocked to the public.
 *
 * We keep only jobs located in the Gulf (or in a region that includes it,
 * such as "Remote – MENA"). Every job links to the employer's own page.
 *
 * Which employers: DEFAULT_BOARDS below, plus any you add in Vercel with
 *   EMPLOYER_BOARDS = "greenhouse:careem:Careem, lever:somecompany:Some Company"
 * (platform:board-name:Display name, separated by commas).
 * A board that doesn't exist (wrong name) is skipped and named in the import note.
 */

export type BoardPlatform = "greenhouse" | "lever" | "ashby" | "smartrecruiters" | "workable";
export const BOARD_PLATFORMS: BoardPlatform[] = ["greenhouse", "lever", "ashby", "smartrecruiters", "workable"];

export interface Board {
  platform: BoardPlatform;
  /** The employer's board name on that platform, as in its careers page address. */
  token: string;
  company: string;
  industry?: string;
}

/**
 * Starting list of Gulf employers. The board names are our best knowledge and
 * have NOT all been confirmed yet: the first live import reports which ones
 * answered, and wrong ones are then removed.
 */
export const DEFAULT_BOARDS: Board[] = [
  { platform: "greenhouse", token: "careem", company: "Careem", industry: "Technology" },
  { platform: "greenhouse", token: "talabat", company: "talabat", industry: "Technology" },
  { platform: "greenhouse", token: "kitopi", company: "Kitopi", industry: "Technology" },
  { platform: "greenhouse", token: "propertyfinder", company: "Property Finder", industry: "Technology" },
  { platform: "greenhouse", token: "anghami", company: "Anghami", industry: "Technology" },
  { platform: "lever", token: "tamara", company: "Tamara", industry: "Banking & Financial Services" },
  { platform: "lever", token: "foodics", company: "Foodics", industry: "Technology" },
  { platform: "lever", token: "sary", company: "Sary", industry: "Technology" },
  { platform: "ashby", token: "tabby", company: "Tabby", industry: "Banking & Financial Services" },
  { platform: "ashby", token: "huspy", company: "Huspy", industry: "Banking & Financial Services" },
  { platform: "ashby", token: "lean", company: "Lean Technologies", industry: "Banking & Financial Services" },
  { platform: "ashby", token: "ziina", company: "Ziina", industry: "Banking & Financial Services" },
  { platform: "ashby", token: "baraka", company: "baraka", industry: "Banking & Financial Services" },
  { platform: "smartrecruiters", token: "AlFuttaim", company: "Al-Futtaim", industry: "Retail" },
  { platform: "smartrecruiters", token: "Chalhoub", company: "Chalhoub Group", industry: "Retail" },
  { platform: "workable", token: "qashio", company: "Qashio", industry: "Banking & Financial Services" },
];

/** Parse EMPLOYER_BOARDS. Invalid entries are ignored. */
export function parseBoards(value: string | undefined): Board[] {
  if (!value) return [];
  return value
    .split(",")
    .map((entry) => entry.trim().split(":").map((p) => p.trim()))
    .filter(([platform, token]) => BOARD_PLATFORMS.includes(platform as BoardPlatform) && /^[A-Za-z0-9._-]{1,80}$/.test(token ?? ""))
    .map(([platform, token, company]) => ({ platform: platform as BoardPlatform, token, company: company || token }))
    .slice(0, 60);
}

/** Default list plus EMPLOYER_BOARDS (EMPLOYER_BOARDS_ONLY=true uses only your list). */
export function configuredBoards(): Board[] {
  const extra = parseBoards(process.env.EMPLOYER_BOARDS);
  const list = process.env.EMPLOYER_BOARDS_ONLY === "true" ? extra : [...DEFAULT_BOARDS, ...extra];
  const seen = new Set<string>();
  return list.filter((b) => {
    const key = `${b.platform}:${b.token.toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/* ------------------------------------------------------------------ helpers */

/** Testing only: send every board request to a local stand-in server instead. */
function base(platform: BoardPlatform, real: string): string {
  const test = process.env.EMPLOYER_BOARDS_TEST_BASE;
  return test ? `${test.replace(/\/$/, "")}/${platform}` : real;
}

function makeJob(
  board: Board,
  rawId: unknown,
  fields: Omit<Job, "id" | "sourceId" | "sourceName" | "sourceJobId" | "company" | "industry" | "seniority" | "skills"> & {
    company?: string;
  },
): Job {
  const sourceJobId = `${board.platform}:${board.token}:${String(rawId)}`;
  return {
    id: `employers:${sourceJobId}`.slice(0, 300),
    sourceId: "employers",
    sourceName: `${board.company} careers`,
    sourceJobId,
    industry: board.industry ?? "Other",
    seniority: inferSeniorityFromTitle(fields.title),
    skills: [],
    ...fields,
    company: fields.company || board.company, // after ...fields, so a missing name never blanks it
  };
}

const validId = (v: unknown) => (typeof v === "string" && v.length > 0) || (typeof v === "number" && Number.isFinite(v));

/* -------------------------------------------------------------- Greenhouse */

export interface GreenhouseJob {
  id?: number | string;
  title?: string;
  absolute_url?: string;
  updated_at?: string;
  first_published?: string;
  location?: { name?: string };
  offices?: { name?: string; location?: string | null }[];
  content?: string;
  company_name?: string;
}

export function mapGreenhouseJob(board: Board, r: GreenhouseJob): Job | undefined {
  const title = htmlToText(r.title);
  const url = safeUrl(r.absolute_url);
  const postedAt = isoDate(r.first_published) ?? isoDate(r.updated_at);
  if (!validId(r.id) || !title || !url || !postedAt) return undefined;
  const places = [r.location?.name, ...(r.offices ?? []).flatMap((o) => [o.name, o.location ?? undefined])].filter(Boolean).join(" · ");
  const location = gulfLocation(places, { allowRegion: true });
  if (!location) return undefined;
  return makeJob(board, r.id, {
    title,
    company: htmlToText(r.company_name) || undefined,
    location,
    remoteType: remoteFromText(r.location?.name, title),
    employmentType: "unspecified",
    description: htmlToText(r.content),
    postedAt,
    applyUrl: url,
  });
}

async function fetchGreenhouse(board: Board): Promise<Job[]> {
  const url = `${base("greenhouse", "https://boards-api.greenhouse.io/v1/boards")}/${encodeURIComponent(board.token)}/jobs?content=true`;
  const data = (await fetchJson(url, 15_000)) as { jobs?: unknown };
  if (!Array.isArray(data.jobs)) throw new Error("unexpected response (no jobs list)");
  return data.jobs.map((r) => mapGreenhouseJob(board, r as GreenhouseJob)).filter((j): j is Job => Boolean(j));
}

/* ------------------------------------------------------------------- Lever */

export interface LeverPosting {
  id?: string;
  text?: string;
  hostedUrl?: string;
  applyUrl?: string;
  createdAt?: number;
  country?: string;
  workplaceType?: string;
  descriptionPlain?: string;
  description?: string;
  additionalPlain?: string;
  lists?: { text?: string; content?: string }[];
  categories?: { location?: string; allLocations?: string[]; commitment?: string; team?: string };
  salaryRange?: { min?: number; max?: number; currency?: string; interval?: string };
}

const LEVER_PERIOD: Record<string, SalaryPeriod> = {
  "per-year-salary": "year",
  "per-month-salary": "month",
  "per-hour-wage": "hour",
};

export function mapLeverPosting(board: Board, r: LeverPosting): Job | undefined {
  const title = htmlToText(r.text);
  const url = safeUrl(r.hostedUrl) ?? safeUrl(r.applyUrl);
  const postedAt = isoDate(r.createdAt);
  if (!validId(r.id) || !title || !url || !postedAt) return undefined;
  const places = [r.country, r.categories?.location, ...(r.categories?.allLocations ?? [])].filter(Boolean).join(" · ");
  const location =
    gulfLocation(r.categories?.location ? `${r.categories.location} ${r.country ?? ""}` : r.country, { allowRegion: true }) ??
    gulfLocation(places, { allowRegion: true });
  if (!location) return undefined;

  const listText = (r.lists ?? []).map((l) => `${htmlToText(l.text)}\n${htmlToText(l.content)}`).join("\n\n");
  const description = [r.descriptionPlain?.trim() || htmlToText(r.description), listText, r.additionalPlain?.trim()]
    .filter(Boolean)
    .join("\n\n");

  let salary: Salary | undefined;
  const sr = r.salaryRange;
  const min = positiveNumber(sr?.min);
  const max = positiveNumber(sr?.max);
  const period = sr?.interval ? LEVER_PERIOD[sr.interval] : undefined;
  const currency = sr?.currency?.toUpperCase();
  if ((min || max) && period && currency && /^[A-Z]{3}$/.test(currency)) {
    salary = { min, max, currency, period, isPublishedByEmployer: true };
  }

  return makeJob(board, r.id, {
    title,
    location,
    remoteType: remoteFromText(r.workplaceType, title),
    employmentType: employmentFromText(r.categories?.commitment),
    description,
    salary,
    postedAt,
    applyUrl: url,
  });
}

async function fetchLever(board: Board): Promise<Job[]> {
  const url = `${base("lever", "https://api.lever.co/v0/postings")}/${encodeURIComponent(board.token)}?mode=json`;
  const data = await fetchJson(url, 15_000);
  if (!Array.isArray(data)) throw new Error("unexpected response (no postings list)");
  return data.map((r) => mapLeverPosting(board, r as LeverPosting)).filter((j): j is Job => Boolean(j));
}

/* ------------------------------------------------------------------- Ashby */

export interface AshbyJob {
  id?: string;
  title?: string;
  location?: string;
  secondaryLocations?: { location?: string; address?: { postalAddress?: { addressCountry?: string } } }[];
  address?: { postalAddress?: { addressCountry?: string; addressLocality?: string } };
  employmentType?: string;
  workplaceType?: string;
  isRemote?: boolean;
  isListed?: boolean;
  publishedAt?: string;
  jobUrl?: string;
  applyUrl?: string;
  descriptionPlain?: string;
  descriptionHtml?: string;
}

export function mapAshbyJob(board: Board, r: AshbyJob): Job | undefined {
  const title = htmlToText(r.title);
  const url = safeUrl(r.jobUrl) ?? safeUrl(r.applyUrl);
  const postedAt = isoDate(r.publishedAt);
  if (!validId(r.id) || !title || !url || !postedAt || r.isListed === false) return undefined;
  const pa = r.address?.postalAddress;
  const main = [r.location, pa?.addressLocality, pa?.addressCountry].filter(Boolean).join(", ");
  const secondary = (r.secondaryLocations ?? []).map((s) => [s.location, s.address?.postalAddress?.addressCountry].filter(Boolean).join(", "));
  const location = gulfLocation(main, { allowRegion: true }) ?? gulfLocation(secondary.join(" · "), { allowRegion: true });
  if (!location) return undefined;
  return makeJob(board, r.id, {
    title,
    location,
    remoteType: r.isRemote ? "remote" : remoteFromText(r.workplaceType, title),
    employmentType: employmentFromText(r.employmentType),
    description: r.descriptionPlain?.trim() || htmlToText(r.descriptionHtml),
    postedAt,
    applyUrl: url,
  });
}

async function fetchAshby(board: Board): Promise<Job[]> {
  const url = `${base("ashby", "https://api.ashbyhq.com/posting-api/job-board")}/${encodeURIComponent(board.token)}`;
  const data = (await fetchJson(url, 15_000)) as { jobs?: unknown };
  if (!Array.isArray(data.jobs)) throw new Error("unexpected response (no jobs list)");
  return data.jobs.map((r) => mapAshbyJob(board, r as AshbyJob)).filter((j): j is Job => Boolean(j));
}

/* --------------------------------------------------------- SmartRecruiters */

export interface SmartRecruitersPosting {
  id?: string;
  name?: string;
  releasedDate?: string;
  company?: { name?: string; identifier?: string };
  location?: { city?: string; region?: string; country?: string; remote?: boolean; hybrid?: boolean; fullLocation?: string };
  typeOfEmployment?: { label?: string; id?: string };
  jobAd?: { sections?: Record<string, { title?: string; text?: string } | undefined> };
}

export function mapSmartRecruitersPosting(board: Board, r: SmartRecruitersPosting): Job | undefined {
  const title = htmlToText(r.name);
  const postedAt = isoDate(r.releasedDate);
  if (!validId(r.id) || !title || !postedAt) return undefined;
  const loc = r.location ?? {};
  const location = gulfLocation(loc.country) ?? gulfLocation([loc.fullLocation, loc.city, loc.region].filter(Boolean).join(", "), { allowRegion: true });
  if (!location) return undefined;
  if (location.countryCode && !location.city) location.city = htmlToText(loc.city) || undefined;
  const companyId = r.company?.identifier || board.token;
  const url = safeUrl(`https://jobs.smartrecruiters.com/${encodeURIComponent(companyId)}/${encodeURIComponent(String(r.id))}`)!;
  const sections = r.jobAd?.sections ?? {};
  const description = ["jobDescription", "qualifications", "additionalInformation", "companyDescription"]
    .map((k) => htmlToText(sections[k]?.text))
    .filter(Boolean)
    .join("\n\n");
  return makeJob(board, r.id, {
    title,
    company: htmlToText(r.company?.name) || undefined,
    location,
    remoteType: loc.remote ? "remote" : loc.hybrid ? "hybrid" : remoteFromText(title),
    employmentType: employmentFromText(r.typeOfEmployment?.label ?? r.typeOfEmployment?.id),
    description,
    descriptionIsExcerpt: !description,
    postedAt,
    applyUrl: url,
  });
}

/** Most SmartRecruiters descriptions need one extra request each, so we fetch details for at most this many. */
const SMARTRECRUITERS_DETAIL_LIMIT = 30;

async function fetchSmartRecruiters(board: Board): Promise<Job[]> {
  const root = `${base("smartrecruiters", "https://api.smartrecruiters.com/v1/companies")}/${encodeURIComponent(board.token)}/postings`;
  const listed: SmartRecruitersPosting[] = [];
  for (let offset = 0; offset < 500; offset += 100) {
    const data = (await fetchJson(`${root}?limit=100&offset=${offset}`, 15_000)) as { content?: unknown; totalFound?: number };
    if (!Array.isArray(data.content)) throw new Error("unexpected response (no postings list)");
    listed.push(...(data.content as SmartRecruitersPosting[]));
    if (data.content.length < 100 || listed.length >= (data.totalFound ?? 0)) break;
  }
  // Keep Gulf postings first, then fetch their full text.
  const gulf = listed.filter((p) => mapSmartRecruitersPosting(board, p));
  const detailed = await mapLimit(gulf.slice(0, SMARTRECRUITERS_DETAIL_LIMIT), 5, async (p) => {
    try {
      return (await fetchJson(`${root}/${encodeURIComponent(String(p.id))}`, 10_000)) as SmartRecruitersPosting;
    } catch {
      return p; // keep the listing without its full description
    }
  });
  return [...detailed, ...gulf.slice(SMARTRECRUITERS_DETAIL_LIMIT)]
    .map((p) => mapSmartRecruitersPosting(board, p))
    .filter((j): j is Job => Boolean(j));
}

/* ---------------------------------------------------------------- Workable */

export interface WorkableJob {
  title?: string;
  shortcode?: string;
  url?: string;
  application_url?: string;
  shortlink?: string;
  published_on?: string;
  created_at?: string;
  country?: string;
  city?: string;
  state?: string;
  telecommuting?: boolean;
  employment_type?: string;
  description?: string;
  locations?: { country?: string; countryCode?: string; city?: string; region?: string }[];
}

export function mapWorkableJob(board: Board, r: WorkableJob): Job | undefined {
  const title = htmlToText(r.title);
  const url = safeUrl(r.url) ?? safeUrl(r.shortlink) ?? safeUrl(r.application_url);
  const postedAt = isoDate(r.published_on) ?? isoDate(r.created_at);
  if (!validId(r.shortcode) || !title || !url || !postedAt) return undefined;
  const firstLoc = r.locations?.[0];
  const location =
    gulfLocation(firstLoc?.countryCode) ??
    gulfLocation([r.city, r.state, r.country].filter(Boolean).join(", ")) ??
    gulfLocation((r.locations ?? []).map((l) => [l.city, l.country].filter(Boolean).join(", ")).join(" · "), { allowRegion: true });
  if (!location) return undefined;
  if (location.countryCode && !location.city) location.city = htmlToText(r.city ?? firstLoc?.city) || undefined;
  const description = htmlToText(r.description);
  return makeJob(board, r.shortcode, {
    title,
    location,
    remoteType: r.telecommuting ? "remote" : remoteFromText(title),
    employmentType: employmentFromText(r.employment_type),
    description,
    descriptionIsExcerpt: !description,
    postedAt,
    applyUrl: url,
  });
}

async function fetchWorkable(board: Board): Promise<Job[]> {
  const url = `${base("workable", "https://apply.workable.com/api/v1/widget/accounts")}/${encodeURIComponent(board.token)}?details=true`;
  const data = (await fetchJson(url, 15_000)) as { jobs?: unknown };
  if (!Array.isArray(data.jobs)) throw new Error("unexpected response (no jobs list)");
  return data.jobs.map((r) => mapWorkableJob(board, r as WorkableJob)).filter((j): j is Job => Boolean(j));
}

/* ------------------------------------------------------------------ source */

const FETCHERS: Record<BoardPlatform, (b: Board) => Promise<Job[]>> = {
  greenhouse: fetchGreenhouse,
  lever: fetchLever,
  ashby: fetchAshby,
  smartrecruiters: fetchSmartRecruiters,
  workable: fetchWorkable,
};

/** Run at most `limit` tasks at the same time. */
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

export interface BoardResult {
  board: string;
  ok: boolean;
  gulfJobs: number;
  error?: string;
}

/** Fetch every board; one failing board never stops the others. */
export async function fetchBoards(boards: Board[]): Promise<{ jobs: Job[]; results: BoardResult[] }> {
  const settled = await mapLimit(boards, 6, async (b) => {
    const label = `${b.platform}:${b.token}`;
    try {
      const jobs = await FETCHERS[b.platform](b);
      return { jobs, result: { board: label, ok: true, gulfJobs: jobs.length } };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const error = /HTTP 404/.test(msg) ? "board not found" : msg.slice(0, 80);
      return { jobs: [] as Job[], result: { board: label, ok: false, gulfJobs: 0, error } };
    }
  });
  return { jobs: settled.flatMap((s) => s.jobs), results: settled.map((s) => s.result) };
}

/** One line for the import log, e.g. "12 of 16 boards answered · Gulf jobs: greenhouse:careem 40… · not found: lever:sary". */
export function summariseBoards(results: BoardResult[]): string {
  const ok = results.filter((r) => r.ok);
  const failed = results.filter((r) => !r.ok);
  const parts = [`${ok.length} of ${results.length} employer boards answered`];
  if (ok.length) parts.push(`Gulf jobs: ${ok.map((r) => `${r.board} ${r.gulfJobs}`).join(", ")}`);
  if (failed.length) parts.push(`failed: ${failed.map((r) => `${r.board} (${r.error})`).join(", ")}`);
  return parts.join(" · ");
}

let lastSummary: string | undefined;

export const employerBoardsSource: JobSource = {
  id: "employers",
  name: "Gulf employer careers pages",
  licence: {
    kind: "employer_board",
    notes:
      "Employers' own public job-board APIs (Greenhouse, Lever, Ashby, SmartRecruiters, Workable), published for showing their vacancies elsewhere. Gulf locations only; every job links to the employer's page.",
  },
  isEnabled: () => process.env.EMPLOYER_BOARDS_ENABLED !== "false" && configuredBoards().length > 0,
  async fetchJobs(): Promise<Job[]> {
    const { jobs, results } = await fetchBoards(configuredBoards());
    lastSummary = summariseBoards(results);
    if (results.every((r) => !r.ok)) throw new Error(`No employer board answered · ${lastSummary}`);
    return jobs;
  },
  lastImportNote: () => lastSummary,
};
