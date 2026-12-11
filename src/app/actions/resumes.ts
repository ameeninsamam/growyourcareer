"use server";

import { getSession, rowToVersion, type ResumeRow } from "@/lib/workspace/server";
import type { ChangeStatus, JobSnapshot, ResumeChange, ResumeVersion } from "@/lib/workspace/types";

/** Saves tailored CV versions for signed-in users (Row Level Security keeps them private). */

type Result<T = null> = { ok: true; data: T } | { ok: false; error: string };

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const KINDS = new Set(["summary", "skills", "reorder", "wording", "addition"]);
const STATUSES = new Set<ChangeStatus>(["pending", "approved", "rejected"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function cleanChanges(changes: ResumeChange[]): ResumeChange[] {
  return (Array.isArray(changes) ? changes : []).slice(0, 200).map((c) => ({
    id: str(c.id, 80),
    kind: KINDS.has(c.kind) ? c.kind : "wording",
    section: str(c.section, 100),
    original: str(c.original, 5000),
    proposed: str(c.proposed, 5000),
    reason: str(c.reason, 1000),
    requirement: str(c.requirement, 500),
    status: STATUSES.has(c.status) ? c.status : "pending",
    edited: c.edited ? true : undefined,
  }));
}

function cleanJob(j: JobSnapshot | null): JobSnapshot | Record<string, never> {
  if (!j) return {};
  return { id: str(j.id, 300), title: str(j.title, 300), company: str(j.company, 300), place: str(j.place, 300), remoteType: j.remoteType, sourceName: str(j.sourceName, 100), applyUrl: str(j.applyUrl, 2000), postedAt: str(j.postedAt, 40), closesAt: j.closesAt ? str(j.closesAt, 40) : undefined, score: j.score, band: j.band };
}

export async function saveResumeVersion(v: ResumeVersion): Promise<Result<ResumeVersion>> {
  const session = await getSession();
  if (session.mode !== "live") return { ok: false, error: "Please sign in again." };
  const row = {
    job_id: v.jobId ? str(v.jobId, 300) : null,
    job_snapshot: cleanJob(v.job),
    title: str(v.title, 200) || "Tailored CV",
    base_text: str(v.baseText, 200000),
    changes: cleanChanges(v.changes),
    status: v.status === "approved" ? "approved" : "draft",
    cover_letter: str(v.coverLetter, 20000),
    updated_at: new Date().toISOString(),
  };
  const q = UUID.test(v.id)
    ? session.supabase.from("resume_versions").update(row).eq("id", v.id)
    : session.supabase.from("resume_versions").insert(row);
  const { data, error } = await q.select("*").single();
  if (error || !data) return { ok: false, error: "Couldn't save this CV version. Please try again." };
  if (!UUID.test(v.id)) await session.supabase.rpc("log_event", { p_action: "resume_version_created", p_details: { job_id: row.job_id } });
  if (row.status === "approved") await session.supabase.rpc("log_event", { p_action: "resume_version_approved", p_details: { id: data.id } });
  return { ok: true, data: rowToVersion(data as ResumeRow) };
}

export async function deleteResumeVersion(id: string): Promise<Result> {
  const session = await getSession();
  if (session.mode !== "live") return { ok: false, error: "Please sign in again." };
  if (!UUID.test(id)) return { ok: true, data: null };
  const { error } = await session.supabase.from("resume_versions").delete().eq("id", id);
  return error ? { ok: false, error: "Couldn't delete it. Please try again." } : { ok: true, data: null };
}
