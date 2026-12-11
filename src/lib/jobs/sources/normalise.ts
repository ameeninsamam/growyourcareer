import type { EmploymentType, RemoteType, Seniority } from "../types";

/**
 * Helpers that every connector uses to turn messy outside data into clean,
 * safe values. Data from other websites is never trusted as-is.
 */

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…", bull: "•",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const n = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

/**
 * Convert an HTML job description to readable plain text.
 * We display descriptions as text (never as HTML), so a malicious listing
 * cannot inject scripts into our pages.
 */
export function htmlToText(html: string | null | undefined): string {
  if (!html) return "";
  // Some APIs double-encode their HTML ("&lt;p&gt;"). If so, decode one layer first.
  const source = /&lt;\/?[a-z]/i.test(html) ? decodeEntities(html) : html;
  let text = source
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<\/(p|div|h[1-6]|li|ul|ol|tr|section)>/gi, "\n")
    .replace(/<[^>]+>/g, "");
  text = decodeEntities(text);
  return text
    .replace(/[ \t ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/\n{2,}(?=• )/g, "\n") // no blank lines between bullet points
    .trim();
}

/** Only allow normal web links. Blocks "javascript:" and other dangerous URL schemes. */
export function safeUrl(url: unknown): string | undefined {
  if (typeof url !== "string") return undefined;
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

/** Parse a date; returns an ISO string, or undefined if it is not a valid date. */
export function isoDate(value: unknown): string | undefined {
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

/** A positive finite number, or undefined. Accepts numeric strings like "85000". */
export function positiveNumber(value: unknown): number | undefined {
  const n = typeof value === "string" ? Number(value.replace(/,/g, "")) : value;
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? n : undefined;
}

/**
 * Estimate seniority from the job title when the source does not provide it.
 * Only clear signals count. Otherwise we answer "unspecified" rather than guess.
 */
export function inferSeniorityFromTitle(title: string): Seniority {
  const t = title.toLowerCase();
  if (/\b(chief|cfo|ceo|coo|cto|cio|ciso|vice president|vp|president|managing director|partner)\b/.test(t)) return "executive";
  if (/\b(director|head of)\b/.test(t)) return "director";
  if (/\b(senior|sr\.?|lead|principal|staff)\b/.test(t)) return "senior";
  if (/\b(junior|jr\.?|graduate|entry[- ]level|trainee|intern|internship|apprentice|assistant)\b/.test(t)) return "entry";
  if (/\bmanager\b/.test(t)) return "manager";
  return "unspecified";
}

export const CURRENCY_BY_COUNTRY: Record<string, string> = {
  GB: "GBP", US: "USD", CA: "CAD", AU: "AUD", NZ: "NZD", IN: "INR", SG: "SGD", ZA: "ZAR",
  DE: "EUR", FR: "EUR", NL: "EUR", IT: "EUR", ES: "EUR", AT: "EUR", BE: "EUR",
  CH: "CHF", PL: "PLN", BR: "BRL", MX: "MXN",
  AE: "AED", QA: "QAR", SA: "SAR", KW: "KWD", BH: "BHD", OM: "OMR",
};

/** Fetch JSON with a timeout so one slow source can never freeze the dashboard. */
export async function fetchJson(url: string, timeoutMs = 10_000): Promise<unknown> {
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "GrowYourCareer/0.1 (job aggregation)" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).host}`);
  return res.json();
}

/** "Full-time", "FullTime", "Permanent", "Contract", "Intern"… → our employment type. */
export function employmentFromText(text: unknown): EmploymentType {
  if (typeof text !== "string") return "unspecified";
  const t = text.toLowerCase().replace(/[\s_-]+/g, "");
  if (/intern/.test(t)) return "internship";
  if (/parttime/.test(t)) return "part_time";
  if (/contract|freelance|consult/.test(t)) return "contract";
  if (/temp|seasonal|fixedterm/.test(t)) return "temporary";
  if (/fulltime|permanent/.test(t)) return "full_time";
  return "unspecified";
}

/** Remote/hybrid only when a source field or the title clearly says so. */
export function remoteFromText(...texts: unknown[]): RemoteType {
  const t = texts.filter((x) => typeof x === "string").join(" ").toLowerCase();
  if (/\bhybrid\b/.test(t)) return "hybrid";
  if (/\bremote\b/.test(t)) return "remote";
  if (/\bon[- ]?site\b|\bin[- ]office\b/.test(t)) return "onsite";
  return "unspecified";
}
