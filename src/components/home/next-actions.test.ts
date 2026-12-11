import { describe, expect, it } from "vitest";
import type { Application, JobSnapshot } from "@/lib/workspace/types";
import { nextActions, type HomeJob } from "./next-actions";

const today = "2026-12-10";
const job = (id: string, extra: Partial<JobSnapshot> = {}): HomeJob => ({ id, title: `Role ${id}`, company: "Co", place: "Doha", remoteType: "onsite", sourceName: "X", applyUrl: "https://x", postedAt: today, score: 90, band: "strong", postedLabel: "today", ...extra });
const app = (id: string, stage: Application["stage"], extra: Partial<Application> = {}): Application => ({
  id: `a${id}`, jobId: id, job: job(id), stage, appliedOn: null, contactName: "", contactEmail: "", followUpOn: null, notes: "", coverLetter: "", resumeVersionId: null, history: [], createdAt: today, updatedAt: today, ...extra,
});
const base = { needsSetup: false, applications: [] as Application[], marks: {}, candidates: [] as HomeJob[], today, demo: false };

describe("nextActions", () => {
  it("puts setup first for new users", () => {
    expect(nextActions({ ...base, needsSetup: true, candidates: [job("1")] })[0].kind).toBe("setup");
  });

  it("ranks interviews and follow-ups above approvals and new matches", () => {
    const r = nextActions({
      ...base,
      applications: [app("1", "cv_tailored"), app("2", "applied", { followUpOn: "2026-12-08" }), app("3", "interview")],
      candidates: [job("9")],
    });
    expect(r.map((a) => a.kind)).toEqual(["interview", "followup", "approve", "prepare"]);
    expect(r[1].detail).toContain("2 days ago");
  });

  it("warns about saved jobs that close soon, but not once applied", () => {
    const soon = job("5", { closesAt: "2026-12-12" });
    expect(nextActions({ ...base, marks: { "5": "saved" }, candidates: [soon] })[0]).toMatchObject({ kind: "deadline", title: expect.stringContaining("in 2 days") });
    const r = nextActions({ ...base, marks: { "5": "saved" }, candidates: [soon], applications: [app("5", "applied", { job: soon })] });
    expect(r.some((a) => a.kind === "deadline")).toBe(false);
  });

  it("suggests only strong matches that aren't tracked or hidden", () => {
    const r = nextActions({ ...base, candidates: [job("1"), job("2", { score: 70, band: "potential" }), job("3")], marks: { "3": "hidden" } });
    expect(r.filter((a) => a.kind === "prepare").map((a) => a.id)).toEqual(["pr:1"]);
  });

  it("falls back to exploring when there's nothing to do", () => {
    expect(nextActions(base)[0].kind).toBe("explore");
  });
});
