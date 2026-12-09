import Link from "next/link";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Badge, Card } from "@/components/ui";
import { EMPLOYMENT_LABELS, REMOTE_LABELS, SENIORITY_LABELS, formatPlace } from "@/lib/jobs/labels";
import { formatClosing, formatDate, formatSalary } from "@/lib/format";
import { getJobById } from "@/lib/jobs/service";

export default async function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await io(); // the closing-date countdown depends on today's date
  const now = new Date();
  const job = await getJobById(decodeURIComponent(id), now);
  if (!job) notFound();

  const place = formatPlace(job.location);
  const closing = formatClosing(job.expiresAt, now);
  const isSample = job.sourceId === "sample";

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <Link href="/" className="text-sm text-indigo-700 hover:underline">
        ← Back to all jobs
      </Link>

      <Card className="mt-4 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">{job.title}</h1>
            <p className="mt-1 text-slate-600">
              {job.company} · {place}
            </p>
          </div>
          {isSample ? (
            <span className="rounded-lg bg-slate-200 px-4 py-2 text-sm font-semibold text-slate-500" title="Sample vacancies have no real application page">
              Sample — cannot apply
            </span>
          ) : (
            <a
              href={job.applyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              View & apply on {job.sourceName} ↗
            </a>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          <Badge tone="accent">{REMOTE_LABELS[job.remoteType]}</Badge>
          <Badge>{EMPLOYMENT_LABELS[job.employmentType]}</Badge>
          <Badge>{SENIORITY_LABELS[job.seniority]}</Badge>
          <Badge>{job.industry}</Badge>
        </div>

        <dl className="mt-6 grid gap-4 rounded-lg bg-slate-50 p-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-slate-500">Salary</dt>
            <dd className="mt-0.5 font-medium text-slate-900">
              {job.salary ? formatSalary(job.salary) : "Not disclosed"}
              {job.salary && (
                <span className="block text-xs font-normal text-slate-500">
                  {job.salary.isPublishedByEmployer ? "Published by employer" : "Estimate — not from employer"}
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
            <dd className="mt-0.5 font-medium text-slate-900">
              {job.expiresAt ? `${formatDate(job.expiresAt)} (${closing})` : "Not stated"}
            </dd>
          </div>
        </dl>

        <section className="mt-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">About the role</h2>
          <p className="mt-2 whitespace-pre-line leading-relaxed text-slate-700">{job.description || "No description provided."}</p>
          {job.descriptionIsExcerpt && !isSample && (
            <p className="mt-3 text-sm text-slate-500">
              This is a shortened description.{" "}
              <a href={job.applyUrl} target="_blank" rel="noopener noreferrer" className="text-indigo-700 hover:underline">
                Read the full listing on {job.sourceName} ↗
              </a>
            </p>
          )}
        </section>

        <section className="mt-6 text-sm text-slate-500">
          Source: <span className="font-medium text-slate-700">{job.sourceName}</span>
          {job.alsoListedOn && job.alsoListedOn.length > 0 && (
            <>
              {" · Also listed on "}
              {job.alsoListedOn.map((l, i) => (
                <span key={l.url}>
                  {i > 0 && ", "}
                  <a href={l.url} target="_blank" rel="noopener noreferrer" className="text-indigo-700 hover:underline">
                    {l.sourceName}
                  </a>
                </span>
              ))}
            </>
          )}
        </section>

        {job.skills.length > 0 && (
        <section className="mt-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Skills mentioned</h2>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {job.skills.map((s) => (
              <li key={s}>
                <Badge>{s}</Badge>
              </li>
            ))}
          </ul>
        </section>
        )}

        <div className="mt-8 rounded-lg border border-dashed border-indigo-200 bg-indigo-50/50 p-4 text-sm text-indigo-900">
          <strong>Coming soon:</strong> see how well your profile matches this role (Phase 5) and tailor your resume for it with your approval at every step (Phase 6).
        </div>
      </Card>
    </div>
  );
}
