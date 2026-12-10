import { countryCodeFromName, countryName } from "@/lib/jobs/labels";
import { canonicalSkill } from "@/lib/talent/skills";
import { isIndustryKey, type IndustryKey } from "@/lib/matching/industries";
import type { Seniority } from "@/lib/jobs/types";

export type CareerLevel = Exclude<Seniority, "unspecified">;
export const CAREER_LEVELS: Record<CareerLevel, string> = {
  entry: "Entry level / graduate",
  mid: "Mid level",
  senior: "Senior / specialist",
  manager: "Manager",
  director: "Director / head of",
  executive: "Executive (C-level)",
};

/** A candidate profile as the app uses it. Everything is typed in or confirmed by the user. */
export type RemotePreference = "any" | "remote" | "hybrid" | "onsite";

export type Profile = {
  fullName: string;
  headline: string;
  locationCountry: string; // ISO code or ""
  locationCity: string;
  yearsExperience: number | null;
  summary: string;
  skills: string[];
  targetTitles: string[];
  preferredCountries: string[]; // ISO codes
  remotePreference: RemotePreference;
  education: string[];
  certifications: string[];
  industries: IndustryKey[];
  seniority: CareerLevel | null;
  salaryExpectation: number | null;
  salaryCurrency: string;
  salaryPeriod: "year" | "month";
};

export const EMPTY_PROFILE: Profile = {
  fullName: "",
  headline: "",
  locationCountry: "",
  locationCity: "",
  yearsExperience: null,
  summary: "",
  skills: [],
  targetTitles: [],
  preferredCountries: [],
  remotePreference: "any",
  education: [],
  certifications: [],
  industries: [],
  seniority: null,
  salaryExpectation: null,
  salaryCurrency: "",
  salaryPeriod: "month",
};

export const REMOTE_PREFERENCE_LABELS: Record<RemotePreference, string> = {
  any: "No preference",
  remote: "Remote only",
  hybrid: "Hybrid",
  onsite: "On-site",
};

/** Database row (snake_case), as stored in public.profiles. */
export type ProfileRow = {
  user_id?: string;
  full_name: string | null;
  headline: string | null;
  location_country: string | null;
  location_city: string | null;
  years_experience: number | string | null;
  summary: string | null;
  skills: string[] | null;
  target_titles: string[] | null;
  preferred_countries: string[] | null;
  remote_preference: string | null;
  education: string[] | null;
  certifications: string[] | null;
  industries?: string[] | null;
  seniority?: string | null;
  salary_expectation?: number | string | null;
  salary_currency?: string | null;
  salary_period?: string | null;
  updated_at?: string;
};

export function rowToProfile(row: ProfileRow | null | undefined): Profile {
  if (!row) return { ...EMPTY_PROFILE };
  const years = row.years_experience === null || row.years_experience === undefined ? null : Number(row.years_experience);
  return {
    fullName: row.full_name ?? "",
    headline: row.headline ?? "",
    locationCountry: row.location_country ?? "",
    locationCity: row.location_city ?? "",
    yearsExperience: years !== null && Number.isFinite(years) ? years : null,
    summary: row.summary ?? "",
    skills: row.skills ?? [],
    targetTitles: row.target_titles ?? [],
    preferredCountries: row.preferred_countries ?? [],
    remotePreference: isRemotePreference(row.remote_preference) ? row.remote_preference : "any",
    education: row.education ?? [],
    certifications: row.certifications ?? [],
    industries: (row.industries ?? []).filter(isIndustryKey),
    seniority: isCareerLevel(row.seniority) ? row.seniority : null,
    salaryExpectation: row.salary_expectation === null || row.salary_expectation === undefined ? null : Number(row.salary_expectation),
    salaryCurrency: row.salary_currency ?? "",
    salaryPeriod: row.salary_period === "year" ? "year" : "month",
  };
}

export function isCareerLevel(v: unknown): v is CareerLevel {
  return typeof v === "string" && v in CAREER_LEVELS;
}

export function profileToRow(p: Profile): Omit<ProfileRow, "user_id" | "updated_at"> {
  const orNull = (s: string) => (s.trim() ? s.trim() : null);
  return {
    full_name: orNull(p.fullName),
    headline: orNull(p.headline),
    location_country: orNull(p.locationCountry),
    location_city: orNull(p.locationCity),
    years_experience: p.yearsExperience,
    summary: orNull(p.summary),
    skills: p.skills,
    target_titles: p.targetTitles,
    preferred_countries: p.preferredCountries,
    remote_preference: p.remotePreference,
    education: p.education,
    certifications: p.certifications,
    industries: p.industries,
    seniority: p.seniority,
    salary_expectation: p.salaryExpectation,
    salary_currency: p.salaryCurrency || null,
    salary_period: p.salaryPeriod,
  };
}

function isRemotePreference(v: unknown): v is RemotePreference {
  return v === "any" || v === "remote" || v === "hybrid" || v === "onsite";
}

/** Splits a text box into a clean list: one item per line (and per comma if allowed), no blanks or repeats. */
export function splitList(text: string, { commas = true, maxItems = 50, maxLength = 200 } = {}): string[] {
  const parts = text.split(commas ? /[\n,;]+/ : /\n+/);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of parts) {
    const item = raw.replace(/^[\s•\-*·]+/, "").replace(/\s+/g, " ").trim().slice(0, maxLength);
    const key = item.toLowerCase();
    if (!item || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
    if (out.length >= maxItems) break;
  }
  return out;
}

/** Turns "UAE, Qatar, remote" style text into country codes; unknown names are reported back. */
export function parseCountries(text: string): { codes: string[]; unknown: string[] } {
  const codes: string[] = [];
  const unknown: string[] = [];
  for (const item of splitList(text, { maxItems: 30, maxLength: 60 })) {
    const code = /^[A-Za-z]{2}$/.test(item) && countryName(item.toUpperCase()) !== item.toUpperCase()
      ? item.toUpperCase()
      : countryCodeFromName(item);
    if (code) {
      if (!codes.includes(code)) codes.push(code);
    } else {
      unknown.push(item);
    }
  }
  return { codes, unknown };
}

export type ParseResult = { ok: true; profile: Profile } | { ok: false; errors: Record<string, string>; profile: Profile };

const text = (form: FormData, name: string) => {
  const v = form.get(name);
  return typeof v === "string" ? v : "";
};

/** Reads and checks the profile form. Never invents anything: it only cleans what the user typed. */
export function parseProfileForm(form: FormData): ParseResult {
  const errors: Record<string, string> = {};

  const fullName = text(form, "fullName").replace(/\s+/g, " ").trim();
  if (fullName.length > 200) errors.fullName = "Please keep your name under 200 characters.";

  const headline = text(form, "headline").replace(/\s+/g, " ").trim();
  if (headline.length > 200) errors.headline = "Please keep the headline under 200 characters.";

  const countryText = text(form, "locationCountry").trim();
  let locationCountry = "";
  if (countryText) {
    const { codes, unknown } = parseCountries(countryText);
    if (codes.length === 1 && unknown.length === 0) locationCountry = codes[0];
    else errors.locationCountry = "Enter one country, for example “Qatar” or “United Arab Emirates”.";
  }

  const locationCity = text(form, "locationCity").replace(/\s+/g, " ").trim();
  if (locationCity.length > 100) errors.locationCity = "Please keep the city under 100 characters.";

  const yearsText = text(form, "yearsExperience").trim();
  let yearsExperience: number | null = null;
  if (yearsText) {
    const n = Number(yearsText.replace(",", "."));
    if (!Number.isFinite(n) || n < 0 || n > 70) errors.yearsExperience = "Enter a number of years between 0 and 70.";
    else yearsExperience = Math.round(n * 10) / 10;
  }

  const summary = text(form, "summary").replace(/\r\n?/g, "\n").trim();
  if (summary.length > 5000) errors.summary = "Please keep the summary under 5,000 characters.";

  const skills: string[] = [];
  for (const s of splitList(text(form, "skills"), { maxItems: 200, maxLength: 80 })) {
    const name = canonicalSkill(s);
    if (name && !skills.some((x) => x.toLowerCase() === name.toLowerCase())) skills.push(name);
  }

  const targetTitles = splitList(text(form, "targetTitles"), { maxItems: 20, maxLength: 120 });

  const { codes: preferredCountries, unknown } = parseCountries(text(form, "preferredCountries"));
  if (unknown.length) errors.preferredCountries = `We didn't recognise: ${unknown.join(", ")}. Use full country names, e.g. “Saudi Arabia”.`;

  const pref = text(form, "remotePreference");
  const remotePreference: RemotePreference = isRemotePreference(pref) ? pref : "any";

  const education = splitList(text(form, "education"), { commas: false, maxItems: 30, maxLength: 300 });
  const certifications = splitList(text(form, "certifications"), { commas: false, maxItems: 50, maxLength: 200 });

  const industries = form.getAll("industries").map(String).filter(isIndustryKey).slice(0, 10);
  const levelText = text(form, "seniority");
  const seniority = isCareerLevel(levelText) ? levelText : null;

  const salaryText = text(form, "salaryExpectation").replace(/[,\s]/g, "");
  let salaryExpectation: number | null = null;
  if (salaryText) {
    const n = Number(salaryText);
    if (!Number.isFinite(n) || n <= 0 || n >= 100_000_000) errors.salaryExpectation = "Enter an amount, e.g. 25000.";
    else salaryExpectation = Math.round(n);
  }
  const salaryCurrency = text(form, "salaryCurrency").trim().toUpperCase();
  if (salaryExpectation !== null && !/^[A-Z]{3}$/.test(salaryCurrency)) errors.salaryCurrency = "Choose a currency.";
  const salaryPeriod = text(form, "salaryPeriod") === "year" ? "year" : "month";

  const profile: Profile = {
    fullName,
    headline,
    locationCountry,
    locationCity,
    yearsExperience,
    summary,
    skills,
    targetTitles,
    preferredCountries,
    remotePreference,
    education,
    certifications,
    industries,
    seniority,
    salaryExpectation,
    salaryCurrency: salaryExpectation === null ? "" : salaryCurrency,
    salaryPeriod,
  };
  return Object.keys(errors).length ? { ok: false, errors, profile } : { ok: true, profile };
}

/** How complete the profile is, so we can nudge the user (not a quality score). */
export function profileCompleteness(p: Profile): { percent: number; missing: string[] } {
  const checks: [boolean, string][] = [
    [Boolean(p.fullName), "your name"],
    [Boolean(p.headline), "a headline"],
    [Boolean(p.locationCountry), "your country"],
    [p.yearsExperience !== null, "years of experience"],
    [p.skills.length >= 3, "at least 3 skills"],
    [p.targetTitles.length > 0, "target job titles"],
    [Boolean(p.summary), "a short summary"],
  ];
  const done = checks.filter(([ok]) => ok).length;
  return { percent: Math.round((done / checks.length) * 100), missing: checks.filter(([ok]) => !ok).map(([, label]) => label) };
}
