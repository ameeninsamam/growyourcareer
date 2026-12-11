import { STAGES, type Application, type JobMark, type JobSnapshot } from "@/lib/workspace/types";

/**
 * Decides what the user should do next, highest value first. Pure logic, so it can be tested:
 * time-critical steps (interviews, follow-ups, deadlines) beat finishing started applications,
 * which beat starting new ones.
 */

export type HomeJob = JobSnapshot & { reason?: string; gap?: string; postedLabel: string };

export type NextAction = {
  id: string;
  kind: "setup" | "interview" | "followup" | "deadline" | "approve" | "submit" | "prepare" | "explore";
  title: string;
  detail: string;
  href: string;
  cta: string;
};

const daysBetween = (a: string, b: string) => Math.round((new Date(`${b.slice(0, 10)}T00:00:00Z`).getTime() - new Date(`${a.slice(0, 10)}T00:00:00Z`).getTime()) / 86_400_000);
const at = (j: { title: string; company: string }) => `${j.title} at ${j.company}`;

export function nextActions(input: {
  needsSetup: boolean;
  applications: Application[];
  marks: Record<string, JobMark>;
  candidates: HomeJob[];
  today: string;
  demo: boolean;
}): NextAction[] {
  const { applications, marks, today } = input;
  const out: NextAction[] = [];
  const prepareHref = (jobId: string) => `/prepare/${encodeURIComponent(jobId)}`;
  const active = applications.filter((a) => a.stage !== "offer" && a.stage !== "rejected");

  if (input.needsSetup) {
    out.push({ id: "setup", kind: "setup", title: "Set up your job search", detail: "Upload your CV once. We read it, you check it, and every job is then scored against your real experience.", href: "/welcome", cta: "Start (2 minutes)" });
  }
  for (const a of active.filter((x) => x.stage === "interview")) {
    out.push({ id: `iv:${a.id}`, kind: "interview", title: `Prepare for your interview: ${at(a.job)}`, detail: "Likely questions and answers built from your CV, plus questions to ask them.", href: "/assistant", cta: "Prepare" });
  }
  for (const a of active.filter((x) => x.followUpOn && x.followUpOn <= today)) {
    const late = daysBetween(a.followUpOn!, today);
    out.push({ id: `fu:${a.id}`, kind: "followup", title: `Follow up: ${at(a.job)}`, detail: late > 0 ? `Due ${late} day${late === 1 ? "" : "s"} ago. A draft message is ready.` : "Due today. A draft message is ready.", href: `/applications?open=${encodeURIComponent(a.id)}`, cta: "Open draft" });
  }
  // Saved or started applications whose advert closes within 3 days.
  const notSubmitted = (jobId: string) => {
    const a = applications.find((x) => x.jobId === jobId);
    return !a || STAGES.indexOf(a.stage) < STAGES.indexOf("applied");
  };
  const watched = new Map<string, JobSnapshot>();
  for (const a of active) watched.set(a.jobId, a.job);
  for (const c of input.candidates) if (marks[c.id] === "saved") watched.set(c.id, c);
  for (const j of watched.values()) {
    if (!j.closesAt || !notSubmitted(j.id)) continue;
    const left = daysBetween(today, j.closesAt);
    if (left < 0 || left > 3) continue;
    out.push({ id: `dl:${j.id}`, kind: "deadline", title: `Closes ${left === 0 ? "today" : `in ${left} day${left === 1 ? "" : "s"}`}: ${at(j)}`, detail: "You saved this job but haven't applied yet.", href: prepareHref(j.id), cta: "Prepare now" });
  }
  for (const a of active.filter((x) => x.stage === "cv_tailored")) {
    out.push({ id: `ap:${a.id}`, kind: "approve", title: `Review your application: ${at(a.job)}`, detail: "Your tailored CV and cover letter are drafted and checked. They need your approval.", href: prepareHref(a.jobId), cta: "Review" });
  }
  for (const a of active.filter((x) => x.stage === "ready")) {
    out.push({ id: `sb:${a.id}`, kind: "submit", title: `Ready to submit: ${at(a.job)}`, detail: input.demo || a.job.isDemo ? "Approved. (DEMO: there's no real application page.)" : "Approved. Apply on the employer's site, then record it here.", href: prepareHref(a.jobId), cta: "Submit" });
  }
  const tracked = new Set(applications.map((a) => a.jobId));
  const fresh = input.candidates.filter((c) => !tracked.has(c.id) && marks[c.id] !== "hidden" && c.band === "strong");
  for (const c of fresh.slice(0, 3)) {
    out.push({ id: `pr:${c.id}`, kind: "prepare", title: `Strong match: ${at(c)}`, detail: `${c.score}% match${c.reason ? `. ${c.reason}` : ""}`, href: prepareHref(c.id), cta: "Prepare my application" });
  }
  if (out.length === 0) {
    out.push({ id: "explore", kind: "explore", title: "No strong new matches right now", detail: "We keep searching automatically. Look at potential matches, or add more target titles to widen the search.", href: "/jobs?fit=good", cta: "See potential matches" });
  }
  return out;
}
