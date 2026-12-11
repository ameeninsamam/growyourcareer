import { countryCodeFromName } from "@/lib/jobs/labels";
import { industriesFromSkills, industriesFromText, type IndustryKey } from "@/lib/matching/industries";
import type { CareerLevel } from "@/lib/profile/profile";
import { bulletText, headingKey, isBullet, splitSections } from "@/lib/resume/structure";
import { detectSkills } from "@/lib/talent/skills";

/**
 * Reads a first draft of the career profile out of the CV text, with simple
 * transparent rules (no AI yet). Every value comes from the CV itself, and
 * `evidence` records the line it came from so the user can check it.
 * Nothing is saved until the user has reviewed and corrected it.
 */

export type ExtractedRole = { title: string; employer: string; start: number; end: number | null; line: string };

export type ExtractedProfile = {
  fullName: string;
  headline: string;
  locationCity: string;
  locationCountry: string; // ISO code or ""
  yearsExperience: number | null;
  seniority: CareerLevel | null;
  skills: string[];
  roles: ExtractedRole[];
  education: string[];
  certifications: string[];
  industries: IndustryKey[];
  summary: string;
  /** Where each value was found, so the review screen can show it. */
  evidence: Partial<Record<"fullName" | "headline" | "location" | "yearsExperience" | "seniority", string>>;
};

const MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?";
const YEAR = "(?:19[6-9]\\d|20[0-4]\\d)";
const DATE = `(?:${MONTH}\\s+)?(?:\\d{1,2}/)?${YEAR}`;
const END = `(?:${DATE}|present|current|now|today|date)`;
const RANGE = new RegExp(`(${DATE})\\s*(?:–|—|-|to|until)\\s*(${END})`, "i");

const CONTACT = /@|https?:|www\.|linkedin|\+?\d[\d\s()-]{6,}/i;
const CERT_PATTERN =
  /\b(CIA|CPA|ACCA|CMA|CFA|CISA|CISM|CISSP|CRMA|CFE|PMP|PRINCE2|CA|ACA|FCCA|CIMA|SHRM-CP|SHRM-SCP|CIPD|ITIL|AWS Certified[^,;\n]*|Six Sigma[^,;\n]*)\b/;

function yearOf(s: string): number | null {
  const m = s.match(/(19|20)\d{2}/);
  return m ? Number(m[0]) : null;
}

const clean = (s: string) => s.replace(/\s+/g, " ").replace(/^[\s|·•,-]+|[\s|·•,-]+$/g, "").trim();

/** "Internal Audit Manager, Example Group, Doha · 2021–present" → title + employer. */
function splitRoleLine(line: string): { title: string; employer: string } {
  const withoutDates = clean(line.replace(RANGE, "").replace(/[()]/g, " "));
  const parts = withoutDates.split(/\s*(?:,|\||·|—|–| - | at | @ )\s*/i).map(clean).filter(Boolean);
  return { title: parts[0] ?? "", employer: parts[1] ?? "" };
}

export function levelFromTitle(title: string): CareerLevel | null {
  const t = title.toLowerCase();
  if (/\b(chief|cfo|ceo|coo|cto|cio|vice president|vp|managing director|partner)\b/.test(t)) return "executive";
  if (/\b(director|head of)\b/.test(t)) return "director";
  if (/\bmanager\b/.test(t)) return "manager";
  if (/\b(senior|lead|principal|specialist|consultant)\b/.test(t)) return "senior";
  if (/\b(intern|trainee|graduate|junior|assistant)\b/.test(t)) return "entry";
  return null;
}

function levelFromYears(y: number | null): CareerLevel | null {
  if (y === null) return null;
  return y < 2 ? "entry" : y < 5 ? "mid" : y < 10 ? "senior" : "manager";
}

export function extractProfileFromCv(text: string, now: Date = new Date()): ExtractedProfile {
  const { sections } = splitSections(text ?? "");
  // The top of the CV: everything before the first real section heading. (A name in
  // capitals looks like a heading, so only known headings such as "EXPERIENCE" end it.)
  const header: string[] = [];
  for (const line of (text ?? "").split("\n")) {
    const key = headingKey(line);
    if (key && key !== "other") break;
    header.push(line);
  }
  const thisYear = now.getUTCFullYear();
  const evidence: ExtractedProfile["evidence"] = {};

  // ---- name, headline, location from the top of the CV
  const top = header.map(clean).filter(Boolean).slice(0, 8);
  let fullName = "";
  let headline = "";
  let locationCity = "";
  let locationCountry = "";
  for (const line of top) {
    // "Jane Example (sample CV)" → "Jane Example": a note in brackets after the name is dropped.
    const nameCandidate = clean(line.replace(/\s*\([^)]*\)\s*$/, ""));
    if (!fullName && !CONTACT.test(line) && /^[\p{L}][\p{L}'.\- ]{2,59}$/u.test(nameCandidate) && nameCandidate.split(/\s+/).length <= 5) {
      fullName = nameCandidate
        .split(/\s+/)
        .map((w) => (w === w.toUpperCase() ? w.charAt(0) + w.slice(1).toLowerCase() : w))
        .join(" ");
      evidence.fullName = line;
      continue;
    }
    // Location: any comma / · / | separated part that is a country name.
    const parts = line.split(/\s*(?:,|·|\||•)\s*/).map(clean);
    const countryIdx = parts.findIndex((p) => countryCodeFromName(p));
    if (!locationCountry && countryIdx >= 0) {
      locationCountry = countryCodeFromName(parts[countryIdx]) ?? "";
      const city = parts[countryIdx - 1];
      if (city && !CONTACT.test(city) && city.split(/\s+/).length <= 3 && !levelFromTitle(city)) locationCity = city;
      evidence.location = line;
      const rest = parts.filter((p, i) => i !== countryIdx && p !== locationCity && !CONTACT.test(p));
      if (!headline && rest.length && fullName) {
        headline = rest.join(" · ");
        evidence.headline = line;
      }
      continue;
    }
    if (!headline && fullName && !CONTACT.test(line) && line.length <= 120) {
      headline = line;
      evidence.headline = line;
    }
  }

  // ---- roles and years from the experience section
  const roles: ExtractedRole[] = [];
  const expLines = sections.filter((s) => s.key === "experience").flatMap((s) => s.lines);
  const scanLines = expLines.length ? expLines : text.split("\n");
  for (const raw of scanLines) {
    if (isBullet(raw)) continue;
    const m = raw.match(RANGE);
    if (!m) continue;
    const start = yearOf(m[1]);
    if (!start) continue;
    const end = /present|current|now|today|date/i.test(m[2]) ? null : yearOf(m[2]);
    const { title, employer } = splitRoleLine(raw);
    if (!title || title.length > 100) continue;
    roles.push({ title, employer, start, end, line: clean(raw) });
  }
  let yearsExperience: number | null = null;
  if (roles.length) {
    // Merge overlapping periods so two jobs held at once aren't counted twice.
    const spans = roles.map((r) => [r.start, Math.min(thisYear, r.end ?? thisYear)] as [number, number]).sort((a, b) => a[0] - b[0]);
    let total = 0;
    let [cs, ce] = spans[0];
    for (const [s, e] of spans.slice(1)) {
      if (s <= ce + 1) ce = Math.max(ce, e); // "…–2020" then "2021–…" is continuous
      else {
        total += ce - cs;
        [cs, ce] = [s, e];
      }
    }
    total += ce - cs;
    yearsExperience = Math.max(0, Math.min(60, total));
    evidence.yearsExperience = `${roles.length} role${roles.length === 1 ? "" : "s"} dated ${Math.min(...roles.map((r) => r.start))}–${roles.some((r) => r.end === null) ? "present" : Math.max(...roles.map((r) => r.end ?? 0))}`;
  }
  const summaryMatch = (sections.find((s) => s.key === "summary")?.lines ?? []).join(" ");
  const yearsInSummary = summaryMatch.match(/(\d{1,2})\+?\s+years?/i);
  if (yearsInSummary && (yearsExperience === null || Math.abs(Number(yearsInSummary[1]) - yearsExperience) <= 2)) {
    yearsExperience = Number(yearsInSummary[1]);
    evidence.yearsExperience = `“${yearsInSummary[0]}” in your summary`;
  }

  const latest = [...roles].sort((a, b) => (b.end ?? 9999) - (a.end ?? 9999) || b.start - a.start)[0];
  if (!headline && latest) {
    headline = latest.title;
    evidence.headline = latest.line;
  }
  let seniority = latest ? levelFromTitle(latest.title) : null;
  if (seniority) evidence.seniority = `latest role: ${latest!.title}`;
  else {
    seniority = levelFromYears(yearsExperience);
    if (seniority) evidence.seniority = `${yearsExperience} years of experience`;
  }

  // ---- education and certifications
  const sectionLines = (key: string) =>
    sections
      .filter((s) => s.key === key)
      .flatMap((s) => s.lines)
      .map((l) => clean(isBullet(l) ? bulletText(l) : l))
      .filter((l) => l.length > 2 && l.length <= 200);
  const education = sectionLines("education").slice(0, 6);
  let certifications = sectionLines("certifications").slice(0, 10);
  if (certifications.length === 0) {
    const seen = new Set<string>();
    for (const line of text.split("\n")) {
      const m = line.match(CERT_PATTERN);
      if (m && !seen.has(m[0])) {
        seen.add(m[0]);
        certifications.push(m[0].trim());
      }
    }
    certifications = certifications.slice(0, 10);
  }

  const skills = detectSkills(text ?? "");
  const industries = [...new Set([...industriesFromSkills(skills), ...industriesFromText([headline, ...roles.map((r) => r.title)].join(" "))])].slice(0, 3);
  const summary = clean(summaryMatch).slice(0, 1200);

  return { fullName, headline, locationCity, locationCountry, yearsExperience, seniority, skills, roles, education, certifications, industries, summary, evidence };
}
