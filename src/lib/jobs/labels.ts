import type { EmploymentType, RemoteType, Seniority } from "./types";

/** Human-readable labels for the codes stored on each job. */

export const REMOTE_LABELS: Record<RemoteType, string> = {
  onsite: "On-site",
  hybrid: "Hybrid",
  remote: "Remote",
  unspecified: "Work arrangement not stated",
};

export const EMPLOYMENT_LABELS: Record<EmploymentType, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
  temporary: "Temporary",
  internship: "Internship",
  unspecified: "Contract type not stated",
};

export const SENIORITY_LABELS: Record<Seniority, string> = {
  entry: "Entry level",
  mid: "Mid level",
  senior: "Senior",
  manager: "Manager",
  director: "Director",
  executive: "Executive",
  unspecified: "Level not stated",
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

/** Reverse lookup, e.g. "United Arab Emirates" -> "AE". Built once from the same Intl data. */
const NAME_TO_CODE: Map<string, string> = (() => {
  const map = new Map<string, string>();
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  for (const a of letters) {
    for (const b of letters) {
      const code = a + b;
      try {
        const name = regionNames.of(code);
        // Unknown codes come back unchanged ("QQ" -> "QQ"); skip those.
        if (name && name !== code) map.set(name.toLowerCase(), code);
      } catch {
        /* invalid code */
      }
    }
  }
  const aliases: Record<string, string> = {
    usa: "US", "united states of america": "US", us: "US", uk: "GB", "great britain": "GB",
    england: "GB", uae: "AE", ksa: "SA", "saudi arabia": "SA", "south korea": "KR", russia: "RU",
  };
  for (const [k, v] of Object.entries(aliases)) map.set(k, v);
  return map;
})();

/** Returns an ISO country code if the text is exactly one recognisable country, otherwise undefined. */
export function countryCodeFromName(name: string | undefined): string | undefined {
  if (!name) return undefined;
  return NAME_TO_CODE.get(name.trim().toLowerCase());
}

/** "Dubai, United Arab Emirates" / "Anywhere" / "Europe". */
export function formatPlace(loc: { countryCode?: string; city?: string; region?: string }): string {
  const parts = [loc.city, loc.countryCode ? countryName(loc.countryCode) : undefined].filter(Boolean);
  if (parts.length > 0) return parts.join(", ");
  return loc.region || "Location not stated";
}
