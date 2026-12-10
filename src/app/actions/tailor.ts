"use server";

import type { Job } from "@/lib/jobs/types";
import { scoreJob, type MatchResult } from "@/lib/matching/score";
import { coverLetterDraft } from "@/lib/resume/cover-letter";
import { tailorCv, type KeywordStatus } from "@/lib/resume/tailor";
import { getProfileContext, getScoredJob } from "@/lib/workspace/server";
import { snapshotOf } from "@/lib/workspace/snapshot";
import type { JobSnapshot, ResumeChange } from "@/lib/workspace/types";

export type TailorInput = { jobId: string; title?: string; company?: string; description?: string };

export type TailorOutput =
  | {
      ok: true;
      job: JobSnapshot;
      changes: ResumeChange[];
      keywords: KeywordStatus[];
      coverLetter: string;
      match: Pick<MatchResult, "score" | "band">;
      cvText: string;
    }
  | { ok: false; error: string };

/**
 * Prepares tailoring suggestions for one job, on the server, from the user's own CV and profile.
 * Jobs added by hand are analysed from the description the user pasted.
 */
export async function prepareTailoring(input: TailorInput): Promise<TailorOutput> {
  const ctx = await getProfileContext();
  if (!ctx.cvText.trim()) return { ok: false, error: "Upload your CV in Profile first. The Resume Studio works from your real CV." };
  const id = String(input.jobId ?? "").slice(0, 300);
  let job: Job | undefined = (await getScoredJob(id))?.job;
  if (!job) {
    const description = String(input.description ?? "").slice(0, 20000);
    if (!description.trim()) {
      return { ok: false, error: "This vacancy is no longer in our listings. Paste its description in My Applications (Add a job manually) to tailor your CV for it." };
    }
    job = {
      id,
      sourceId: "manual",
      sourceName: "Added manually",
      sourceJobId: id,
      title: String(input.title ?? "Vacancy").slice(0, 300),
      company: String(input.company ?? "").slice(0, 300),
      location: {},
      remoteType: "unspecified",
      employmentType: "unspecified",
      seniority: "unspecified",
      industry: "",
      description,
      skills: [],
      applyUrl: "",
      postedAt: new Date().toISOString(),
    };
  }
  const match = scoreJob(job, ctx.candidate);
  const { changes, keywords } = tailorCv(ctx.cvText, ctx.profile, job, match);
  const snap = snapshotOf(job, match);
  return {
    ok: true,
    job: job.sourceId === "manual" ? { ...snap, manual: true, description: job.description } : snap,
    changes,
    keywords,
    coverLetter: coverLetterDraft(ctx.profile, snap, match),
    match: { score: match.score, band: match.band },
    cvText: ctx.cvText,
  };
}
