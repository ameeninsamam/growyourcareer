import Link from "next/link";
import type { Job } from "@/lib/jobs/types";
import { EMPLOYMENT_LABELS, REMOTE_LABELS, SENIORITY_LABELS, formatPlace } from "@/lib/jobs/labels";
import { formatClosing, formatPosted, formatSalary, previewText } from "@/lib/format";
import { Badge, Card } from "./ui";

export function JobCard({ job, now }: { job: Job; now: Date }) {
  const place = formatPlace(job.location);
  const closing = formatClosing(job.expiresAt, now);
  const closingSoon = job.expiresAt !== undefined && new Date(job.expiresAt).getTime() - now.getTime() < 7 * 86400000;

  return (
    <Card className="p-5 transition hover:border-indigo-300 hover:shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">
            <Link href={`/jobs/${encodeURIComponent(job.id)}`} className="hover:text-indigo-700 hover:underline">
              {job.title}
            </Link>
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            {job.company} · {place}
          </p>
        </div>
        <p className="shrink-0 text-xs text-slate-500">{formatPosted(job.postedAt, now)}</p>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {job.remoteType !== "unspecified" && <Badge tone="accent">{REMOTE_LABELS[job.remoteType]}</Badge>}
        {job.employmentType !== "unspecified" && <Badge>{EMPLOYMENT_LABELS[job.employmentType]}</Badge>}
        {job.seniority !== "unspecified" && <Badge>{SENIORITY_LABELS[job.seniority]}</Badge>}
        <Badge>{job.industry}</Badge>
        {closing && <Badge tone={closingSoon ? "warn" : "neutral"}>{closing}</Badge>}
      </div>

      <p className="mt-3 line-clamp-2 text-sm text-slate-600">{previewText(job.description)}</p>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <p className="text-sm font-medium text-slate-800">
          {job.salary ? formatSalary(job.salary) : <span className="font-normal text-slate-400">Salary not disclosed</span>}
        </p>
        <p className="text-xs text-slate-400">
          via {job.sourceName}
          {job.alsoListedOn?.length ? ` + ${job.alsoListedOn.length} more` : ""}
        </p>
      </div>
    </Card>
  );
}
