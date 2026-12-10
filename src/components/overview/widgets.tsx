"use client";

import Link from "next/link";
import { Bookmark, BriefcaseBusiness, FileCheck2, Sparkles } from "lucide-react";
import { useWorkspace } from "@/components/workspace/provider";
import { Card, CardHeader, DemoBadge, EmptyState, ScorePill, StatTile, cn } from "@/components/ui";
import { formatAgo } from "@/lib/format";
import { STAGES, STAGE_LABELS, SUBMITTED_STAGES, type JobSnapshot, type Stage } from "@/lib/workspace/types";

/** Overview parts that depend on the user's own tracker (kept in the browser for the demo). */

export function ApplicationTiles() {
  const { applications } = useWorkspace();
  const submitted = applications.filter((a) => (SUBMITTED_STAGES as readonly Stage[]).includes(a.stage)).length;
  const interviews = applications.filter((a) => a.stage === "interview").length;
  return (
    <>
      <StatTile label="Applications submitted" value={submitted} hint={`${applications.length} in tracker`} href="/applications" />
      <StatTile label="Interviews" value={interviews} hint={interviews ? "Prepare in Career Assistant" : "None scheduled"} href="/applications" />
    </>
  );
}

const CV_STATUS: Partial<Record<Stage, string>> = { cv_tailored: "CV tailored", ready: "CV tailored", applied: "Applied", assessment: "Applied", interview: "Applied", offer: "Applied" };

export function BestOpportunities({ jobs }: { jobs: (JobSnapshot & { employment?: string; posted: string })[] }) {
  const { applications, marks } = useWorkspace();
  const visible = jobs.filter((j) => marks[j.id] !== "hidden").slice(0, 6);
  return (
    <Card>
      <CardHeader
        title="Best opportunities"
        description="Highest estimated match first. A score is an estimate of fit, not a prediction of being hired."
        action={
          <Link href="/matches" className="shrink-0 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400">
            All matches →
          </Link>
        }
      />
      {visible.length === 0 ? (
        <div className="p-5">
          <EmptyState title="No matches yet">Add your skills and target roles in your profile, then run a search.</EmptyState>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {visible.map((j) => {
            const app = applications.find((a) => a.jobId === j.id);
            const cv = app ? (CV_STATUS[app.stage] ?? "Not tailored yet") : "Not tailored yet";
            return (
              <li key={j.id} className="flex items-center gap-4 px-5 py-3.5 hover:bg-slate-50/60">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/jobs/${encodeURIComponent(j.id)}`} className="truncate text-sm font-medium text-slate-900 hover:text-indigo-700 hover:underline">
                      {j.title}
                    </Link>
                    {j.isDemo && <DemoBadge />}
                    {marks[j.id] === "saved" && <Bookmark className="h-3.5 w-3.5 text-indigo-600" aria-label="Saved" />}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {j.company} · {j.place}
                    {j.employment ? ` · ${j.employment}` : ""} · via {j.sourceName} · {j.posted}
                  </p>
                  <p className="mt-1 flex flex-wrap gap-x-3 text-xs">
                    <span className="font-medium text-slate-700">{j.salaryText ?? <span className="font-normal text-slate-400">Salary not disclosed</span>}</span>
                    <span className={cn("inline-flex items-center gap-1", cv === "Not tailored yet" ? "text-slate-400" : "text-emerald-700 dark:text-emerald-400")}>
                      <FileCheck2 className="h-3 w-3" /> {cv}
                    </span>
                  </p>
                </div>
                {j.score !== undefined && j.band && <ScorePill score={j.score} band={j.band} size="sm" />}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/** Horizontal bar chart: one hue, direct value labels, so it reads without colour. */
export function PipelineChart() {
  const { applications, marks } = useWorkspace();
  const saved = Object.values(marks).filter((m) => m === "saved").length;
  const counts = STAGES.map((s) => ({ key: s, label: STAGE_LABELS[s], n: applications.filter((a) => a.stage === s).length }));
  const rows = [{ key: "saved", label: "Saved jobs", n: saved }, ...counts];
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <Card>
      <CardHeader
        title="Application pipeline"
        description="Number of jobs at each stage"
        action={
          <Link href="/applications" className="shrink-0 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400">
            Open tracker →
          </Link>
        }
      />
      <ul className="space-y-2 p-5" aria-label="Jobs per stage">
        {rows.map((r) => (
          <li key={r.key} className="grid grid-cols-[104px_1fr_24px] items-center gap-3 text-xs" title={`${r.label}: ${r.n}`}>
            <span className="truncate text-slate-600">{r.label}</span>
            <span className="h-4 rounded-r bg-slate-100/70">
              <span className="block h-full rounded-r bg-indigo-500 transition-[width] duration-500" style={{ width: r.n ? `${(r.n / max) * 100}%` : 0 }} />
            </span>
            <span className="text-right font-medium tabular-nums text-slate-900">{r.n}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

type Activity = { at: string; icon: "job" | "app" | "stage"; text: string; href: string };

export function RecentActivity({ newJobs, now }: { newJobs: { id: string; title: string; company: string; postedAt: string; score?: number }[]; now: string }) {
  const { applications } = useWorkspace();
  const events: Activity[] = [];
  for (const a of applications) {
    a.history.forEach((h, i) =>
      events.push({
        at: h.at,
        icon: i === 0 ? "app" : "stage",
        text: i === 0 ? `Added ${a.job.title} at ${a.job.company} to your tracker` : `${a.job.title} at ${a.job.company} moved to ${STAGE_LABELS[h.stage]}`,
        href: "/applications",
      }),
    );
  }
  for (const j of newJobs) events.push({ at: j.postedAt, icon: "job", text: `New vacancy: ${j.title} at ${j.company}${j.score !== undefined ? ` (${j.score}% match)` : ""}`, href: `/jobs/${encodeURIComponent(j.id)}` });
  const recent = events.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
  const nowDate = new Date(now);
  const Icon = { job: Sparkles, app: BriefcaseBusiness, stage: FileCheck2 };
  return (
    <Card>
      <CardHeader title="Recent activity" />
      {recent.length === 0 ? (
        <p className="p-5 text-sm text-slate-500">Nothing yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {recent.map((e, i) => {
            const I = Icon[e.icon];
            return (
              <li key={i}>
                <Link href={e.href} className="flex items-start gap-3 px-5 py-3 text-sm hover:bg-slate-50/60">
                  <I className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <span className="min-w-0 flex-1 text-slate-700">{e.text}</span>
                  <span className="shrink-0 text-xs text-slate-400">{formatAgo(e.at, nowDate)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
