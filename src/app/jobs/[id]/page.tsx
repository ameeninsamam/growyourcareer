import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, Building2, Check, ExternalLink, Minus } from "lucide-react";
import { JobActions, PrepareButton } from "@/components/jobs/job-actions";
import { MatchAnalysis } from "@/components/jobs/match-analysis";
import { Badge, BAND_TONE, Card, DemoBadge, ScorePill } from "@/components/ui";
import { EMPLOYMENT_LABELS, REMOTE_LABELS, SENIORITY_LABELS, formatPlace } from "@/lib/jobs/labels";
import { formatClosing, formatDate, formatSalary } from "@/lib/format";
import { BAND_LABELS } from "@/lib/matching/score";
import { getNow, getProfileContext, getScoredJob, getScoredJobs } from "@/lib/workspace/server";
import { snapshotOf } from "@/lib/workspace/snapshot";

export default async function JobDetailPage({ params }: PageProps<"/jobs/[id]">) {
  const { id } = await params;
  const [now, item, ctx, catalogue] = await Promise.all([getNow(), getScoredJob(decodeURIComponent(id)), getProfileContext(), getScoredJobs()]);
  if (!item) notFound();
  const { job, match } = item;

  const place = formatPlace(job.location);
  const closing = formatClosing(job.expiresAt, now);
  const isDemo = job.sourceId === "sample";
  const snap = snapshotOf(job, match);
  const sameCompany = catalogue.items.filter((i) => i.job.company === job.company && i.job.id !== job.id);
  const missing = [...match.missingRequired.map((s) => ({ s, kind: "required" })), ...match.missingOther.map((s) => ({ s, kind: "mentioned" })), ...match.missingPreferred.map((s) => ({ s, kind: "preferred" }))];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <Link href="/jobs" className="text-sm text-slate-500 hover:text-slate-900">
        ← Discover
      </Link>

      {/* Overview */}
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{job.title}</h1>
            {isDemo && <DemoBadge />}
          </div>
          <p className="mt-1 text-slate-600">
            {job.company} · {place}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {job.remoteType !== "unspecified" && <Badge tone="accent">{REMOTE_LABELS[job.remoteType]}</Badge>}
            {job.employmentType !== "unspecified" && <Badge>{EMPLOYMENT_LABELS[job.employmentType]}</Badge>}
            {job.seniority !== "unspecified" && <Badge>{SENIORITY_LABELS[job.seniority]}</Badge>}
            {job.industry && <Badge>{job.industry}</Badge>}
          </div>
        </div>
        <ScorePill score={match.score} band={match.band} />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <PrepareButton job={snap} size="lg" />
        <JobActions job={snap} showPrepare={false} />
      </div>
      <p className="mt-2 text-xs text-slate-500">Builds a tailored CV and cover letter from your own CV, checks them, and saves them here for your approval. Nothing is sent.</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-6">
          <dl className="grid gap-4 rounded-xl border border-slate-200 bg-surface p-5 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-slate-500">Salary</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {job.salary ? formatSalary(job.salary) : "Not disclosed"}
                {job.salary && (
                  <span className="block text-xs font-normal text-slate-500">{job.salary.isPublishedByEmployer ? "Published by employer" : "Estimate, not from employer"}</span>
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

          {/* Why it ranks where it does */}
          <Card className="p-5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900">Why this is a {match.score}% match</h2>
              <Badge tone={BAND_TONE[match.band]}>{BAND_LABELS[match.band]}</Badge>
            </div>
            <p className="mt-1 text-sm text-slate-600">{match.recommendation}</p>
            <div className="mt-4 grid gap-5 md:grid-cols-2">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Reasons</h3>
                {match.reasons.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-500">We found little evidence of a fit in your profile or CV.</p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {match.reasons.slice(0, 4).map((r) => (
                      <li key={r} className="flex gap-2 text-sm text-slate-700">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> {r}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Missing requirements</h3>
                {missing.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-500">None found against what the advert states.</p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {missing.slice(0, 6).map((m) => (
                      <li key={m.s} className="flex gap-2 text-sm text-slate-700">
                        <Minus className={m.kind === "required" ? "mt-0.5 h-4 w-4 shrink-0 text-red-600" : "mt-0.5 h-4 w-4 shrink-0 text-amber-600"} />
                        <span>
                          {m.s} <span className="text-xs text-slate-500">({m.kind === "required" ? "required" : m.kind === "preferred" ? "preferred" : "mentioned"})</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            {match.concerns.length > 0 && (
              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <p className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5" /> Check your eligibility
                </p>
                <ul className="mt-1 space-y-0.5">
                  {match.concerns.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
            )}
            <details className="mt-4 border-t border-slate-100 pt-3">
              <summary className="cursor-pointer text-sm font-medium text-indigo-600 dark:text-indigo-400">See the full score breakdown</summary>
              <div className="mt-4">
                <MatchAnalysis match={match} />
              </div>
            </details>
            {ctx.mode === "live" && !ctx.hasCv && (
              <p className="mt-3 text-xs text-slate-500">
                <Link href="/welcome" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                  Upload your CV
                </Link>{" "}
                for a fairer comparison.
              </p>
            )}
          </Card>

          {/* Original advert */}
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-slate-900">Original job description</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">{job.description || "No description provided."}</p>
            {job.descriptionIsExcerpt && !isDemo && (
              <p className="mt-3 text-sm text-slate-500">
                This is a shortened description, so the match uses less information.{" "}
                <a href={job.applyUrl} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline dark:text-indigo-400">
                  Read the full listing on {job.sourceName} ↗
                </a>
              </p>
            )}
          </Card>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-20 lg:self-start">
          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Building2 className="h-4 w-4 text-slate-400" /> {job.company}
            </h2>
            <p className="mt-2 text-xs text-slate-500">
              We don&apos;t hold verified company information yet, so nothing here is guessed. Research the employer before applying.
            </p>
            <ul className="mt-3 space-y-1.5 text-sm">
              {sameCompany.length > 0 && (
                <li>
                  <Link href={`/jobs?company=${encodeURIComponent(job.company)}&fit=all`} className="text-indigo-600 hover:underline dark:text-indigo-400">
                    {sameCompany.length} other open role{sameCompany.length === 1 ? "" : "s"} here
                  </Link>
                </li>
              )}
              {!isDemo && (
                <li>
                  <a href={`https://www.google.com/search?q=${encodeURIComponent(`${job.company} company`)}`} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline dark:text-indigo-400">
                    Search the web for {job.company} ↗
                  </a>
                </li>
              )}
            </ul>
          </Card>

          <Card className="p-5 text-sm">
            <h2 className="text-sm font-semibold text-slate-900">Source and application link</h2>
            <p className="mt-2 text-slate-600">
              Found on <span className="font-medium text-slate-800">{job.sourceName}</span>
              {job.alsoListedOn && job.alsoListedOn.length > 0 && (
                <>
                  {", also listed on "}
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
              .
            </p>
            {isDemo ? (
              <p className="mt-3 text-xs text-slate-500">DEMO vacancy: there is no real application page.</p>
            ) : (
              <a href={job.applyUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                Open the original advert <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            <p className="mt-3 break-all text-[11px] text-slate-400">Job ID {job.id}</p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
