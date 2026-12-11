import type { Job } from "@/lib/jobs/types";
import { formatPlace } from "@/lib/jobs/labels";
import { formatSalary } from "@/lib/format";
import type { MatchResult } from "@/lib/matching/score";
import type { JobSnapshot } from "./types";

export function snapshotOf(job: Job, match?: MatchResult): JobSnapshot {
  return {
    id: job.id,
    title: job.title,
    company: job.company,
    place: job.remoteType === "remote" && !job.location.countryCode ? `Remote · ${formatPlace(job.location)}` : formatPlace(job.location),
    remoteType: job.remoteType,
    sourceName: job.sourceName,
    applyUrl: job.applyUrl,
    salaryText: job.salary ? formatSalary(job.salary) : undefined,
    postedAt: job.postedAt,
    closesAt: job.expiresAt || undefined,
    score: match?.score,
    band: match?.band,
    isDemo: job.sourceId === "sample" || undefined,
  };
}
