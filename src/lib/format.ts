import type { Salary } from "./jobs/types";

const PERIOD_LABEL: Record<Salary["period"], string> = {
  year: "per year",
  month: "per month",
  hour: "per hour",
};

function money(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    // Unknown currency code: fall back to "12,000 XYZ".
    return `${amount.toLocaleString("en")} ${currency}`;
  }
}

/** e.g. "AED 25,000 – AED 32,000 per month". Salaries are shown in their original currency. */
export function formatSalary(salary: Salary): string {
  const { min, max, currency, period } = salary;
  let range: string;
  if (min !== undefined && max !== undefined) range = `${money(min, currency)} – ${money(max, currency)}`;
  else if (min !== undefined) range = `From ${money(min, currency)}`;
  else if (max !== undefined) range = `Up to ${money(max, currency)}`;
  else return "Salary not disclosed";
  return `${range} ${PERIOD_LABEL[period]}`;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** "Today", "Yesterday", "5 days ago". */
export function formatPosted(iso: string, now: Date = new Date()): string {
  const days = Math.floor((now.getTime() - new Date(iso).getTime()) / DAY_MS);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return `${days} days ago`;
}

/** "Closes in 5 days", "Closes today". Returns undefined if the expiry date is unknown. */
export function formatClosing(iso: string | undefined, now: Date = new Date()): string | undefined {
  if (!iso) return undefined;
  const days = Math.ceil((new Date(iso).getTime() - now.getTime()) / DAY_MS);
  if (days <= 0) return "Closes today";
  if (days === 1) return "Closes tomorrow";
  return `Closes in ${days} days`;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** "just now", "12 minutes ago", "3 hours ago", "2 days ago". */
export function formatAgo(iso: string, now: Date = new Date()): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

/**
 * One-paragraph preview for job cards. Line breaks become sentence breaks, so
 * a heading such as "About Teleport" does not run into the next sentence.
 */
export function previewText(description: string): string {
  return description
    .split(/\n+/)
    .map((line) => line.replace(/^•\s*/, "").trim())
    .filter(Boolean)
    .map((line) => (/[.!?:;,]$/.test(line) ? line : `${line}.`))
    .join(" ");
}
