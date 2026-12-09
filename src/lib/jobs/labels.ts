import type { EmploymentType, RemoteType, Seniority } from "./types";

/** Human-readable labels for the codes stored on each job. */

export const REMOTE_LABELS: Record<RemoteType, string> = {
  onsite: "On-site",
  hybrid: "Hybrid",
  remote: "Remote",
};

export const EMPLOYMENT_LABELS: Record<EmploymentType, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
  temporary: "Temporary",
  internship: "Internship",
};

export const SENIORITY_LABELS: Record<Seniority, string> = {
  entry: "Entry level",
  mid: "Mid level",
  senior: "Senior",
  manager: "Manager",
  director: "Director",
  executive: "Executive",
};

/** Country names come from the browser/Node built-in Intl API — no extra library needed. */
const regionNames = new Intl.DisplayNames(["en"], { type: "region" });

export function countryName(code: string): string {
  try {
    return regionNames.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}
