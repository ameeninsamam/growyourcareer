"use client";

import Link from "next/link";
import { ArrowRight, CalendarClock, CheckCircle2, FileCheck2, MessageSquare, Search, Send, Sparkles, UserRound } from "lucide-react";
import { Badge, buttonClass, Card, CardHeader, cn, DemoBadge, ScorePill } from "@/components/ui";
import { useWorkspace } from "@/components/workspace/provider";
import { STAGE_LABELS } from "@/lib/workspace/types";
import { nextActions, type HomeJob, type NextAction } from "./next-actions";

const ICON: Record<NextAction["kind"], typeof Sparkles> = {
  setup: UserRound,
  interview: MessageSquare,
  followup: CalendarClock,
  deadline: CalendarClock,
  approve: FileCheck2,
  submit: Send,
  prepare: Sparkles,
  explore: Search,
};

export function HomeBoard({ newJobs, bestJobs, needsSetup, today }: { newJobs: HomeJob[]; bestJobs: HomeJob[]; needsSetup: boolean; today: string }) {
  const { applications, marks, mode } = useWorkspace();
  const tracked = new Set(applications.map((a) => a.jobId));
  const visible = (j: HomeJob) => marks[j.id] !== "hidden";
  const candidates = [...bestJobs, ...newJobs.filter((n) => !bestJobs.some((b) => b.id === n.id))];
  const actions = nextActions({ needsSetup, applications, marks, candidates, today, demo: mode === "demo" });
  const [top, ...rest] = actions;
  const TopIcon = ICON[top.kind];
  const awaiting = applications.filter((a) => a.stage === "cv_tailored" || a.stage === "ready");
  const fresh = newJobs.filter(visible).slice(0, 3);
  const best = bestJobs.filter(visible).slice(0, 5);

  return (
    <div className="space-y-6">
      {/* 4. What should I do next? — the single most valuable action */}
      <section aria-label="Your next step">
        <div className="rounded-2xl border border-indigo-200 bg-gradient-to-b from-indigo-50/70 to-surface p-5 dark:border-indigo-900 dark:from-indigo-950/40 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">Your next step</p>
          <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 gap-3">
              <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-indigo-600 text-white">
                <TopIcon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">{top.title}</h2>
                <p className="mt-0.5 text-sm text-slate-600">{top.detail}</p>
              </div>
            </div>
            <Link href={top.href} className={buttonClass("primary", "lg")}>
              {top.cta} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {rest.length > 0 && (
            <div className="mt-5 border-t border-indigo-100 pt-4 dark:border-indigo-900">
              <p className="text-xs font-medium text-slate-500">Then</p>
              <ul className="mt-2 space-y-1">
                {rest.slice(0, 4).map((a) => {
                  const I = ICON[a.kind];
                  return (
                    <li key={a.id}>
                      <Link href={a.href} className="group flex items-center gap-2.5 rounded-md px-1 py-1.5 text-sm hover:bg-white/60 dark:hover:bg-slate-800/40">
                        <I className="h-4 w-4 shrink-0 text-slate-400" />
                        <span className="min-w-0 flex-1 truncate text-slate-700">{a.title}</span>
                        <span className="shrink-0 text-xs font-medium text-indigo-600 opacity-80 group-hover:opacity-100 dark:text-indigo-400">{a.cta} →</span>
                      </Link>
                    </li>
                  );
                })}
                {rest.length > 4 && <li className="px-1 pt-1 text-xs text-slate-500">and {rest.length - 4} more</li>}
              </ul>
            </div>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 2. Which opportunities suit me best? */}
        <Card>
          <CardHeader
            title="Best suited to you"
            description="Highest estimated fit first. A score is an estimate, not a prediction of being hired."
            action={<Link href="/jobs" className="shrink-0 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400">All matches →</Link>}
          />
          <JobList jobs={best} tracked={tracked} empty="No strong matches yet. Add target titles and skills in your Profile to sharpen the search." />
        </Card>

        {/* 1. What's new? */}
        <Card>
          <CardHeader
            title="New opportunities"
            description="Posted in the last 3 days and a good fit"
            action={<Link href="/jobs?posted=3&fit=good" className="shrink-0 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400">See all new →</Link>}
          />
          <JobList jobs={fresh} tracked={tracked} empty="Nothing new that fits well in the last 3 days. We search automatically, so check back tomorrow." />
        </Card>
      </div>

      {/* 3. What is waiting for my approval? */}
      <Card>
        <CardHeader title="Ready for your approval" description="Applications we've prepared that need you to review, approve or submit" action={<Link href="/applications" className="shrink-0 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400">Applications →</Link>} />
        {awaiting.length === 0 ? (
          <p className="px-5 py-4 text-sm text-slate-500">Nothing waiting. Open a job and press <strong>Prepare my application</strong>; it will appear here for your review.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {awaiting.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900">
                    {a.job.title} {(a.isDemo || a.job.isDemo) && <DemoBadge />}
                  </p>
                  <p className="text-xs text-slate-500">{a.job.company}</p>
                </div>
                <Badge tone={a.stage === "ready" ? "good" : "accent"}>
                  {a.stage === "ready" ? <CheckCircle2 className="h-3 w-3" /> : null} {a.stage === "ready" ? "Approved, not yet submitted" : STAGE_LABELS[a.stage]}
                </Badge>
                <Link href={`/prepare/${encodeURIComponent(a.jobId)}`} className={buttonClass(a.stage === "ready" ? "primary" : "secondary", "sm")}>
                  {a.stage === "ready" ? "Submit" : "Review"}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function JobList({ jobs, tracked, empty }: { jobs: HomeJob[]; tracked: Set<string>; empty: string }) {
  if (jobs.length === 0) return <p className="px-5 py-4 text-sm text-slate-500">{empty}</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {jobs.map((j) => (
        <li key={j.id} className="flex items-start gap-3 px-5 py-3.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/jobs/${encodeURIComponent(j.id)}`} className="truncate text-sm font-medium text-slate-900 hover:text-indigo-700 hover:underline">
                {j.title}
              </Link>
              {j.isDemo && <DemoBadge />}
              {tracked.has(j.id) && <Badge>In applications</Badge>}
            </div>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              {j.company} · {j.place} · {j.postedLabel}
              {j.salaryText ? ` · ${j.salaryText}` : ""}
            </p>
            {j.reason && <p className={cn("mt-1 line-clamp-1 text-xs text-slate-600")}>✓ {j.reason}</p>}
          </div>
          {j.score !== undefined && j.band && <ScorePill score={j.score} band={j.band} size="sm" />}
        </li>
      ))}
    </ul>
  );
}
