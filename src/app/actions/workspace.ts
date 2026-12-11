"use server";

import { autoFollowUp } from "@/lib/workspace/reminders";
import { cleanAlerts, getSession, rowToApplication } from "@/lib/workspace/server";
import { isStage, type AlertSettings, type Application, type ApplicationPatch, type JobMark, type JobSnapshot, type Stage } from "@/lib/workspace/types";

/**
 * Saves workspace changes for signed-in users. Row Level Security limits every
 * query to the user's own rows. (Demo changes stay in the visitor's browser.)
 */

type Result<T = null> = { ok: true; data: T } | { ok: false; error: string };

async function live() {
  const session = await getSession();
  if (session.mode !== "live") throw new Error("not signed in");
  return session;
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const date = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

function cleanSnapshot(s: JobSnapshot): JobSnapshot {
  return {
    id: str(s.id, 300),
    title: str(s.title, 300),
    company: str(s.company, 300),
    place: str(s.place, 300),
    remoteType: ["onsite", "hybrid", "remote"].includes(s.remoteType) ? s.remoteType : "unspecified",
    sourceName: str(s.sourceName, 100),
    applyUrl: /^https?:\/\//i.test(s.applyUrl) ? str(s.applyUrl, 2000) : "",
    salaryText: s.salaryText ? str(s.salaryText, 200) : undefined,
    postedAt: str(s.postedAt, 40),
    closesAt: s.closesAt ? str(s.closesAt, 40) : undefined,
    score: typeof s.score === "number" ? Math.round(s.score) : undefined,
    band: s.band,
    description: s.manual && s.description ? str(s.description, 20000) : undefined,
    manual: s.manual || undefined,
  };
}

export async function setJobMark(snapshot: JobSnapshot, mark: JobMark | null): Promise<Result> {
  try {
    const { supabase } = await live();
    const job = cleanSnapshot(snapshot);
    const { error } = mark
      ? await supabase.from("job_marks").upsert({ job_id: job.id, mark, job_snapshot: job })
      : await supabase.from("job_marks").delete().eq("job_id", job.id);
    return error ? { ok: false, error: "Couldn't save. Please try again." } : { ok: true, data: null };
  } catch {
    return { ok: false, error: "Please sign in again." };
  }
}

export async function createApplication(snapshot: JobSnapshot, stage: Stage): Promise<Result<Application>> {
  try {
    const { supabase } = await live();
    if (!isStage(stage)) return { ok: false, error: "Unknown stage." };
    const job = cleanSnapshot(snapshot);
    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from("applications")
      .upsert(
        { job_id: job.id, job_snapshot: job, stage, history: [{ stage, at: now }], updated_at: now },
        { onConflict: "user_id,job_id", ignoreDuplicates: false },
      )
      .select("*")
      .single();
    if (error || !data) return { ok: false, error: "Couldn't add it to your applications. Please try again." };
    await supabase.rpc("log_event", { p_action: "application_added", p_details: { stage } });
    return { ok: true, data: rowToApplication(data) };
  } catch {
    return { ok: false, error: "Please sign in again." };
  }
}

export async function updateApplication(id: string, patch: ApplicationPatch): Promise<Result<Application>> {
  try {
    const { supabase } = await live();
    const { data: current } = await supabase.from("applications").select("*").eq("id", id).maybeSingle();
    if (!current) return { ok: false, error: "That application no longer exists." };
    const now = new Date().toISOString();
    const update: Record<string, unknown> = { updated_at: now };
    if (patch.stage !== undefined) {
      if (!isStage(patch.stage)) return { ok: false, error: "Unknown stage." };
      update.stage = patch.stage;
      if (patch.stage !== current.stage) update.history = [...(current.history ?? []), { stage: patch.stage, at: now }].slice(-100);
      if (patch.stage === "applied" && !current.applied_on && patch.appliedOn === undefined) update.applied_on = now.slice(0, 10);
      const follow = autoFollowUp({ from: current.stage, to: patch.stage, current: current.follow_up_on, today: now.slice(0, 10), requested: patch.followUpOn });
      if (follow !== undefined) update.follow_up_on = follow;
    }
    if (patch.appliedOn !== undefined) update.applied_on = date(patch.appliedOn);
    if (patch.followUpOn !== undefined) update.follow_up_on = date(patch.followUpOn);
    if (patch.contactName !== undefined) update.contact_name = str(patch.contactName, 200);
    if (patch.contactEmail !== undefined) update.contact_email = str(patch.contactEmail, 254);
    if (patch.notes !== undefined) update.notes = str(patch.notes, 20000);
    if (patch.coverLetter !== undefined) update.cover_letter = str(patch.coverLetter, 20000);
    if (patch.resumeVersionId !== undefined) update.resume_version_id = patch.resumeVersionId;
    const { data, error } = await supabase.from("applications").update(update).eq("id", id).select("*").single();
    if (error || !data) return { ok: false, error: "Couldn't save the change. Please try again." };
    if (patch.stage && patch.stage !== current.stage) {
      await supabase.rpc("log_event", { p_action: "application_stage", p_details: { stage: patch.stage } });
    }
    return { ok: true, data: rowToApplication(data) };
  } catch {
    return { ok: false, error: "Please sign in again." };
  }
}

export async function deleteApplication(id: string): Promise<Result> {
  try {
    const { supabase } = await live();
    const { error } = await supabase.from("applications").delete().eq("id", id);
    return error ? { ok: false, error: "Couldn't remove it. Please try again." } : { ok: true, data: null };
  } catch {
    return { ok: false, error: "Please sign in again." };
  }
}

export async function saveAlertSettings(settings: AlertSettings): Promise<Result<AlertSettings>> {
  try {
    const { supabase } = await live();
    const clean = cleanAlerts(settings);
    const { error } = await supabase.from("user_settings").upsert({ automation: clean, updated_at: new Date().toISOString() });
    if (error) return { ok: false, error: "Couldn't save your settings. Please try again." };
    await supabase.rpc("log_event", { p_action: "settings_changed", p_details: { alerts: clean } });
    return { ok: true, data: clean };
  } catch {
    return { ok: false, error: "Please sign in again." };
  }
}
