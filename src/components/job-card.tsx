import Link from "next/link";
import type { Job } from "@/lib/jobs/types";
import { EMPLOYMENT_LABELS, REMOTE_LABELS, SENIORITY_LABELS, formatPlace } from "@/lib/jobs/labels";
import { formatClosing, formatPosted, formatSalary, previewText } from "@/lib/format";
import type { MatchResult } from "@/lib/matching/score";
import { snapshotOf } from "@/lib/workspace/snapshot";
import { JobActions } from "./jobs/job-actions";
import { Badge, Card, DemoBadge, ScorePill } from "./ui";

export function JobCard({ job, match, now }: { job: Job; match: MatchResult; now: Date }) {
  const place = formatPlace(job.location);
  const closing = formatClosing(job.expiresAt, now);
  const closingSoon = job.expiresAt !== undefined && new Date(job.expiresAt).getTime() - now.getTime() < 7 * 86400000;
  const isDemo = job.sourceId === "sample";

  return (
    <Card className="p-5 hover:border-slate-300">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[15px] font-semibold text-slate-900">
              <Link href={`/jobs/${encodeURIComponent(job.id)}`} className="hover:text-indigo-700 hover:underline">
                {job.title}
              </Link>
            </h2>
            {isDemo && <DemoBadge />}
          </div>
          <p className="mt-0.5 text-sm text-slate-600">
            {job.company} · {place} · <span className="text-slate-400">{formatPosted(job.postedAt, now)}</span>
          </p>
        </div>
        <ScorePill score={match.score} band={match.band} />
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {job.remoteType !== "unspecified" && <Badge tone="accent">{REMOTE_LABELS[job.remoteType]}</Badge>}
        {job.employmentType !== "unspecified" && <Badge>{EMPLOYMENT_LABELS[job.employmentType]}</Badge>}
        {job.seniority !== "unspecified" && <Badge>{SENIORITY_LABELS[job.seniority]}</Badge>}
        {job.industry && <Badge>{job.industry}</Badge>}
        {closing && <Badge tone={closingSoon ? "warn" : "neutral"}>{closing}</Badge>}
      </div>

      <p className="mt-3 line-clamp-2 text-sm text-slate-600">{previewText(job.description)}</p>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <p className="text-sm font-medium text-slate-800">
          {job.salary ? (
            <>
              {formatSalary(job.salary)}{" "}
              <span className="text-xs font-normal text-slate-400">({job.salary.isPublishedByEmployer ? "published" : "estimate"})</span>
            </>
          ) : (
            <span className="font-normal text-slate-400">Salary not disclosed</span>
          )}
        </p>
        <p className="text-xs text-slate-400">
          via {job.sourceName}
          {job.alsoListedOn?.length ? ` + ${job.alsoListedOn.length} more` : ""}
        </p>
      </div>
      <div className="mt-3">
        <JobActions job={snapshotOf(job, match)} layout="compact" />
      </div>
    </Card>
  );
}
