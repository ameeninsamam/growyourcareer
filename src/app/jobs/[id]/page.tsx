import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { JobActions } from "@/components/jobs/job-actions";
import { MatchAnalysis } from "@/components/jobs/match-analysis";
import { Badge, buttonClass, Card, CardHeader, DemoBadge } from "@/components/ui";
import { EMPLOYMENT_LABELS, REMOTE_LABELS, SENIORITY_LABELS, formatPlace } from "@/lib/jobs/labels";
import { formatClosing, formatDate, formatSalary } from "@/lib/format";
import { getNow, getProfileContext, getScoredJob } from "@/lib/workspace/server";
import { snapshotOf } from "@/lib/workspace/snapshot";

export default async function JobDetailPage({ params }: PageProps<"/jobs/[id]">) {
  const { id } = await params;
  const [now, item, ctx] = await Promise.all([getNow(), getScoredJob(decodeURIComponent(id)), getProfileContext()]);
  if (!item) notFound();
  const { job, match } = item;

  const place = formatPlace(job.location);
  const closing = formatClosing(job.expiresAt, now);
  const isDemo = job.sourceId === "sample";

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <Link href="/jobs" className="text-sm text-slate-500 hover:text-slate-900">
        ← Discover Jobs
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{job.title}</h1>
            {isDemo && <DemoBadge />}
          </div>
          <p className="mt-1 text-slate-600">
            {job.company} · {place}
          </p>
        </div>
        {isDemo ? (
          <span className={buttonClass("secondary", "md", "pointer-events-none opacity-60")} title="DEMO vacancies have no real application page">
            DEMO, cannot apply
          </span>
        ) : (
          <a href={job.applyUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("primary")}>
            View & apply on {job.sourceName} <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>
      <div className="mt-4">
        <JobActions job={snapshotOf(job, match)} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_420px]">
        <Card className="order-2 p-6 lg:order-1">
          <div className="flex flex-wrap gap-1.5">
            {job.remoteType !== "unspecified" && <Badge tone="accent">{REMOTE_LABELS[job.remoteType]}</Badge>}
            {job.employmentType !== "unspecified" && <Badge>{EMPLOYMENT_LABELS[job.employmentType]}</Badge>}
            {job.seniority !== "unspecified" && <Badge>{SENIORITY_LABELS[job.seniority]}</Badge>}
            {job.industry && <Badge>{job.industry}</Badge>}
          </div>

          <dl className="mt-5 grid gap-4 rounded-lg bg-slate-50 p-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-slate-500">Salary</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {job.salary ? formatSalary(job.salary) : "Not disclosed"}
                {job.salary && (
                  <span className="block text-xs font-normal text-slate-500">
                    {job.salary.isPublishedByEmployer ? "Published by employer" : "Estimate, not from employer"}
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Posted</dt>
              <dd className="mt-0.5 font-medium text-slate-900">{formatDate(job.postedAt)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Closing date</dt>
              <dd className="mt-0.5 font-medium text-slate-900">{job.expiresAt ? `${formatDate(job.expiresAt)} (${closing})` : "Not stated"}</dd>
            </div>
          </dl>

          <section className="mt-6">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">About the role</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">{job.description || "No description provided."}</p>
            {job.descriptionIsExcerpt && !isDemo && (
              <p className="mt-3 text-sm text-slate-500">
                This is a shortened description, so the match uses less information.{" "}
                <a href={job.applyUrl} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline dark:text-indigo-400">
                  Read the full listing on {job.sourceName} ↗
                </a>
              </p>
            )}
          </section>

          <section className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500">
            Source: <span className="font-medium text-slate-700">{job.sourceName}</span> · Job ID {job.id}
            {job.alsoListedOn && job.alsoListedOn.length > 0 && (
              <>
                {" · Also listed on "}
                {job.alsoListedOn.map((l, i) => (
                  <span key={l.url}>
                    {i > 0 && ", "}
                    <a href={l.url} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline dark:text-indigo-400">
                      {l.sourceName}
                    </a>
                  </span>
                ))}
              </>
            )}
          </section>
        </Card>

        <Card className="order-1 self-start lg:order-2 lg:sticky lg:top-20">
          <CardHeader
            title="Match analysis"
            description={ctx.mode === "demo" ? "Against the DEMO candidate's profile" : "Against your profile and latest CV"}
          />
          <div className="p-5">
            <MatchAnalysis match={match} compact />
            {ctx.mode === "live" && !ctx.hasCv && (
              <p className="mt-4 text-xs text-slate-500">
                <Link href="/profile" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                  Upload your CV
                </Link>{" "}
                for a fairer comparison.
              </p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
