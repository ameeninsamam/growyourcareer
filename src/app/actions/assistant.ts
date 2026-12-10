"use server";

import { answer, type Answer } from "@/lib/assistant/answer";
import { getProfileContext, getScoredJobs } from "@/lib/workspace/server";

export async function askAssistant(question: string, tracked: { jobId: string; stage: string }[]): Promise<Answer> {
  const q = String(question ?? "").slice(0, 500);
  const [ctx, catalogue] = await Promise.all([getProfileContext(), getScoredJobs()]);
  const safeTracked = (Array.isArray(tracked) ? tracked : []).slice(0, 500).map((t) => ({ jobId: String(t.jobId).slice(0, 300), stage: String(t.stage).slice(0, 20) }));
  return answer(q, { items: catalogue.items, profile: ctx.profile, cvText: ctx.cvText, tracked: safeTracked });
}
