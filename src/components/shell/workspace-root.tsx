import type { ReactNode } from "react";
import Link from "next/link";
import { WorkspaceProvider } from "@/components/workspace/provider";
import { getNow, getProfileContext, getScoredJobs, getUserState } from "@/lib/workspace/server";
import { snapshotOf } from "@/lib/workspace/snapshot";
import { annualSalary } from "@/lib/jobs/filters";
import type { AlertCandidate } from "@/lib/workspace/types";
import type { Profile } from "@/lib/profile/profile";
import { AppShell } from "./app-shell";
import { NotificationMenu, UserMenu } from "./topbar-menus";

/** What the user has stated in their profile, as plain text the fact check can compare against. */
function profileEvidence(p: Profile): string {
  return [
    p.headline,
    p.skills.join(", "),
    p.yearsExperience !== null ? `${p.yearsExperience} years` : "",
    ...p.certifications,
    ...p.education,
    ...p.targetTitles,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Loads the user's workspace once and wraps every page in the app frame. */
export async function WorkspaceRoot({ children }: { children: ReactNode }) {
  const [ctx, state, scored, now] = await Promise.all([getProfileContext(), getUserState(), getScoredJobs(), getNow()]);
  const threeDaysAgo = now.getTime() - 3 * 86_400_000;
  const expectation = ctx.profile.salaryExpectation && ctx.profile.salaryCurrency
    ? { annual: ctx.profile.salaryExpectation * (ctx.profile.salaryPeriod === "month" ? 12 : 1), currency: ctx.profile.salaryCurrency }
    : null;
  const newMatches: AlertCandidate[] = scored.items
    .filter((i) => i.match.score >= 50 && new Date(i.job.postedAt).getTime() >= threeDaysAgo)
    .sort((a, b) => b.match.score - a.match.score)
    .slice(0, 30)
    .map((i) => ({
      ...snapshotOf(i.job, i.match),
      countryCode: i.job.location.countryCode,
      belowExpectation: Boolean(expectation && i.job.salary?.currency === expectation.currency && annualSalary(i.job) > 0 && annualSalary(i.job) < expectation.annual),
    }));

  const inThreeDays = now.getTime() + 3 * 86_400_000;
  const closingSoon = scored.items
    // Every job closing soon (a short list); the menu keeps only those the user saved, in the browser,
    // so jobs saved a moment ago (or in the demo) are included too.
    .filter((i) => i.job.expiresAt && new Date(i.job.expiresAt).getTime() <= inThreeDays)
    .slice(0, 100)
    .map((i) => snapshotOf(i.job, i.match));

  return (
    <WorkspaceProvider mode={ctx.mode} initial={state} profileEvidence={profileEvidence(ctx.profile)}>
      <AppShell
        topbarRight={
          <>
            <NotificationMenu newMatches={newMatches} closingSoon={closingSoon} today={now.toISOString().slice(0, 10)} />
            <UserMenu email={ctx.email} name={ctx.mode === "live" ? ctx.profile.fullName : ""} />
          </>
        }
      >
        {ctx.mode === "demo" && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-900 sm:px-6 no-print">
            <strong>DEMO workspace.</strong> You&apos;re viewing a fictional candidate, with DEMO vacancies alongside real ones.{" "}
            <Link href="/login" className="font-medium underline">
              Sign in
            </Link>{" "}
            and upload your CV to see your own matches.
          </div>
        )}
        {ctx.mode === "live" && ctx.setupMissing && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-900 sm:px-6">
            <strong>One setup step left:</strong> run <code>supabase/migrations/0003_workspace.sql</code> in Supabase so saved jobs and
            applications can be stored.
          </div>
        )}
        {children}
      </AppShell>
    </WorkspaceProvider>
  );
}

export function ShellSkeleton() {
  return (
    <div className="flex min-h-screen">
      <div className="hidden w-60 border-r border-slate-200 bg-surface md:block" />
      <div className="flex-1">
        <div className="h-14 border-b border-slate-200 bg-surface" />
        <div className="mx-auto max-w-6xl space-y-4 p-6">
          <div className="h-6 w-48 animate-pulse rounded bg-slate-200" />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
          <div className="h-64 animate-pulse rounded-xl bg-slate-100" />
        </div>
      </div>
    </div>
  );
}
