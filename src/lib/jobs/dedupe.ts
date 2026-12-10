import type { Job } from "./types";

/**
 * Duplicate detection.
 *
 * The same vacancy is often posted on several sites with small differences:
 * "Senior Accountant (m/f/d)" at "Acme Ltd." vs "Senior Accountant" at "ACME".
 * We build a "fingerprint" from the cleaned-up company, title and place,
 * and keep one copy per fingerprint: the most complete one.
 */

const COMPANY_SUFFIXES =
  /\b(inc|incorporated|ltd|limited|llc|llp|plc|gmbh|ag|sa|sas|bv|pty|co|corp|corporation|company|group|holdings?|wll|fzco|fz llc|fze|est)\b/g;

function clean(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // remove accents
    .replace(/\((sample|demo)\)/g, "")
    .replace(/\./g, "") // "W.L.L." -> "wll", "Ltd." -> "ltd"
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normaliseCompany(company: string): string {
  return clean(company).replace(COMPANY_SUFFIXES, "").replace(/\s+/g, " ").trim();
}

export function normaliseTitle(title: string): string {
  return clean(
    title
      // gender and other markers common in European ads: (m/f/d), (w/m/d), (h/f)
      .replace(/\((?:[mfwdhx]\s*\/\s*)+[mfwdhx]\)/gi, "")
      // work arrangement and urgency notes that do not change the job itself
      .replace(/[-–|(]\s*(remote|hybrid|on-?site|urgent|immediate start|full[- ]time|part[- ]time)\s*\)?/gi, ""),
  )
    .replace(/\bsr\b/g, "senior")
    .replace(/\bjr\b/g, "junior")
    .replace(/\bmgr\b/g, "manager");
}

export function jobFingerprint(job: Job): string {
  const place = job.location.countryCode ?? clean(job.location.region ?? "");
  return [normaliseCompany(job.company), normaliseTitle(job.title), place].join("|");
}

/** Higher score = more useful listing to keep. */
function completeness(job: Job): number {
  return (
    (job.salary ? 4 : 0) +
    (job.descriptionIsExcerpt ? 0 : 3) +
    (job.expiresAt ? 1 : 0) +
    (job.location.city ? 1 : 0) +
    Math.min(job.description.length / 1000, 2)
  );
}

/**
 * Remove duplicates. The kept job lists the others in `alsoListedOn`,
 * so the user can still see (and the sources still get credit for) every listing.
 */
export function dedupeJobs(jobs: Job[]): { jobs: Job[]; duplicatesRemoved: number } {
  const groups = new Map<string, Job[]>();
  for (const job of jobs) {
    const key = jobFingerprint(job);
    const group = groups.get(key);
    if (group) group.push(job);
    else groups.set(key, [job]);
  }

  const result: Job[] = [];
  for (const group of groups.values()) {
    if (group.length === 1) {
      result.push(group[0]);
      continue;
    }
    const sorted = [...group].sort((a, b) => completeness(b) - completeness(a));
    const [best, ...others] = sorted;
    result.push({
      ...best,
      // The earliest posting date is the real "posted" date.
      postedAt: group.map((j) => j.postedAt).sort()[0],
      alsoListedOn: others
        .filter((o) => o.applyUrl !== best.applyUrl)
        .map((o) => ({ sourceName: o.sourceName, url: o.applyUrl })),
    });
  }
  return { jobs: result, duplicatesRemoved: jobs.length - result.length };
}
