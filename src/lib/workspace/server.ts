import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isAuthConfigured } from "@/lib/auth/config";
import { createUserClient, getCurrentUser, type CurrentUser } from "@/lib/auth/user-client";
import { getJobCatalogue, type JobCatalogue } from "@/lib/jobs/service";
import { demoJobs } from "@/lib/jobs/sources/sample-source";
import { isExpired } from "@/lib/jobs/filters";
import type { Job } from "@/lib/jobs/types";
import { scoreJob, type Candidate, type MatchResult } from "@/lib/matching/score";
import { rowToProfile, type Profile } from "@/lib/profile/profile";
import { candidateFromProfile, DEMO_CV_TEXT, DEMO_PROFILE, demoUserState } from "./demo";
import { snapshotOf } from "./snapshot";
import { DEFAULT_ALERTS, isStage, type AlertSettings, type Application, type JobMark, type JobSnapshot, type ResumeChange, type ResumeVersion, type UserState, type WorkspaceMode } from "./types";
import { tailorCv } from "@/lib/resume/tailor";
import { coverLetterDraft } from "@/lib/resume/cover-letter";

/**
 * Everything a page needs about "the current user's workspace", loaded once per request.
 * Signed-out visitors get the fictional DEMO workspace.
 */

/** "Now", read once per request (so every part of a page agrees on the time). */
export const getNow = cache(async (): Promise<Date> => {
  await connection();
  return new Date();
});

export type Session = { mode: "demo" } | { mode: "live"; user: CurrentUser; supabase: SupabaseClient };

export const getSession = cache(async (): Promise<Session> => {
  // Sessions are per-visitor: never part of a prerendered page.
  await connection();
  if (!isAuthConfigured()) return { mode: "demo" };
  const supabase = await createUserClient();
  const user = supabase ? await getCurrentUser(supabase) : null;
  return supabase && user ? { mode: "live", user, supabase } : { mode: "demo" };
});

export type ProfileContext = {
  mode: WorkspaceMode;
  email: string | null;
  profile: Profile;
  cvText: string;
  hasCv: boolean;
  candidate: Candidate;
  /** True when the workspace tables (0003) haven't been created yet. */
  setupMissing: boolean;
};

export const getProfileContext = cache(async (): Promise<ProfileContext> => {
  const session = await getSession();
  if (session.mode === "demo") {
    return {
      mode: "demo",
      email: null,
      profile: DEMO_PROFILE,
      cvText: DEMO_CV_TEXT,
      hasCv: true,
      candidate: candidateFromProfile(DEMO_PROFILE, DEMO_CV_TEXT),
      setupMissing: false,
    };
  }
  const { supabase, user } = session;
  const [profileRes, cvRes, settingsRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle(),
    supabase.from("cv_documents").select("extracted_text").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("user_settings").select("user_id").limit(1),
  ]);
  const profile = rowToProfile(profileRes.data);
  const cvText = cvRes.data?.extracted_text ?? "";
  return {
    mode: "live",
    email: user.email,
    profile,
    cvText,
    hasCv: Boolean(cvRes.data),
    candidate: candidateFromProfile(profile, cvText),
    setupMissing: Boolean(settingsRes.error),
  };
});

export type ScoredJob = { job: Job; match: MatchResult };

export type ScoredCatalogue = Omit<JobCatalogue, "jobs"> & { items: ScoredJob[]; demoJobCount: number };

export const getScoredJobs = cache(async (): Promise<ScoredCatalogue> => {
  const now = await getNow();
  const [catalogue, ctx] = await Promise.all([getJobCatalogue(now), getProfileContext()]);
  let jobs = catalogue.jobs;
  let demoJobCount = jobs.filter((j) => j.sourceId === "sample").length;
  if (ctx.mode === "demo") {
    // Visitors see the DEMO vacancies alongside the real ones, all scored against the DEMO candidate.
    const ids = new Set(jobs.map((j) => j.id));
    const extra = demoJobs(now).filter((j) => !ids.has(j.id) && !isExpired(j, now));
    jobs = [...extra, ...jobs];
    demoJobCount += extra.length;
  }
  const items = jobs.map((job) => ({ job, match: scoreJob(job, ctx.candidate) }));
  return { ...catalogue, items, demoJobCount };
});

export async function getScoredJob(id: string): Promise<ScoredJob | undefined> {
  const { items } = await getScoredJobs();
  return items.find((i) => i.job.id === id);
}

type ApplicationRow = {
  id: string;
  job_id: string;
  job_snapshot: JobSnapshot;
  stage: string;
  applied_on: string | null;
  contact_name: string | null;
  contact_email: string | null;
  follow_up_on: string | null;
  notes: string | null;
  cover_letter: string | null;
  resume_version_id: string | null;
  history: { stage: string; at: string }[];
  created_at: string;
  updated_at: string;
};

export function rowToApplication(r: ApplicationRow): Application {
  return {
    id: r.id,
    jobId: r.job_id,
    job: r.job_snapshot,
    stage: isStage(r.stage) ? r.stage : "interested",
    appliedOn: r.applied_on,
    contactName: r.contact_name ?? "",
    contactEmail: r.contact_email ?? "",
    followUpOn: r.follow_up_on,
    notes: r.notes ?? "",
    coverLetter: r.cover_letter ?? "",
    resumeVersionId: r.resume_version_id,
    history: (r.history ?? []).filter((h) => isStage(h.stage)) as Application["history"],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export type ResumeRow = {
  id: string;
  job_id: string | null;
  job_snapshot: JobSnapshot | Record<string, never>;
  title: string;
  base_text: string;
  changes: ResumeChange[];
  status: "draft" | "approved";
  cover_letter: string;
  created_at: string;
  updated_at: string;
};

export function rowToVersion(r: ResumeRow): ResumeVersion {
  return {
    id: r.id,
    jobId: r.job_id,
    job: r.job_snapshot && "id" in r.job_snapshot ? (r.job_snapshot as JobSnapshot) : null,
    title: r.title,
    baseText: r.base_text,
    changes: Array.isArray(r.changes) ? r.changes : [],
    status: r.status,
    coverLetter: r.cover_letter ?? "",
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

/** Accept only known alert settings with sensible values. */
export function cleanAlerts(raw: unknown): AlertSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<AlertSettings>;
  return {
    paused: r.paused === true,
    minScore: typeof r.minScore === "number" && r.minScore >= 50 && r.minScore <= 100 ? Math.round(r.minScore) : DEFAULT_ALERTS.minScore,
    countries: Array.isArray(r.countries) ? r.countries.filter((c): c is string => typeof c === "string" && /^[A-Z]{2}$/.test(c)).slice(0, 30) : [],
    excludeBelowSalary: r.excludeBelowSalary === true,
    followUpReminders: r.followUpReminders !== false,
  };
}

/** A fictional tailored CV so visitors can try the approval workflow. */
async function demoResumeVersion(now: Date): Promise<ResumeVersion | null> {
  const item = await getScoredJob("sample:s-001");
  if (!item) return null;
  const { changes } = tailorCv(DEMO_CV_TEXT, DEMO_PROFILE, item.job, item.match);
  // Show every state: the first suggestion approved, the second rejected, the rest waiting.
  const seeded = changes.map((c, i) => ({ ...c, status: (i === 0 ? "approved" : i === 1 ? "rejected" : "pending") as ResumeChange["status"] }));
  const at = new Date(now.getTime() - 6 * 86_400_000).toISOString();
  return {
    id: "demo-resume-1",
    jobId: item.job.id,
    job: snapshotOf(item.job, item.match),
    title: `${item.job.title} at ${item.job.company}`,
    baseText: DEMO_CV_TEXT,
    changes: seeded,
    status: "draft",
    coverLetter: coverLetterDraft(DEMO_PROFILE, snapshotOf(item.job, item.match), item.match),
    createdAt: at,
    updatedAt: at,
    isDemo: true,
  };
}

/** Saved jobs and applications. For the demo this is the starting point; the browser keeps demo changes. */
export const getUserState = cache(async (): Promise<UserState> => {
  const session = await getSession();
  if (session.mode === "demo") {
    const now = await getNow();
    const snapshots = new Map(demoJobs(now).map((j) => [j.id, snapshotOf(j)]));
    const { items } = await getScoredJobs();
    for (const { job, match } of items) if (snapshots.has(job.id)) snapshots.set(job.id, snapshotOf(job, match));
    const state = demoUserState(snapshots, now);
    const version = await demoResumeVersion(now);
    if (version) {
      state.resumeVersions = [version];
      state.applications = state.applications.map((a) => (a.jobId === version.jobId ? { ...a, resumeVersionId: version.id } : a));
    }
    return state;
  }
  const { supabase } = session;
  const [marksRes, appsRes, versionsRes, settingsRes] = await Promise.all([
    supabase.from("job_marks").select("job_id, mark"),
    supabase.from("applications").select("*").order("updated_at", { ascending: false }),
    supabase.from("resume_versions").select("*").order("updated_at", { ascending: false }).limit(200),
    supabase.from("user_settings").select("automation").maybeSingle(),
  ]);
  const marks: Record<string, JobMark> = {};
  for (const m of marksRes.data ?? []) if (m.mark === "saved" || m.mark === "hidden") marks[m.job_id] = m.mark;
  return {
    marks,
    applications: ((appsRes.data ?? []) as ApplicationRow[]).map(rowToApplication),
    resumeVersions: ((versionsRes.data ?? []) as ResumeRow[]).map(rowToVersion),
    alerts: cleanAlerts(settingsRes.data?.automation),
  };
});
