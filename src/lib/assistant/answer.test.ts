import { describe, expect, it } from "vitest";
import { demoJobs } from "@/lib/jobs/sources/sample-source";
import { scoreJob } from "@/lib/matching/score";
import { candidateFromProfile, DEMO_CV_TEXT, DEMO_PROFILE } from "@/lib/workspace/demo";
import { answer, findJobs } from "./answer";

const now = new Date("2026-12-10T12:00:00Z");
const cand = candidateFromProfile(DEMO_PROFILE, DEMO_CV_TEXT);
const items = demoJobs(now).map((job) => ({ job, match: scoreJob(job, cand) }));
const ctx = { items, profile: DEMO_PROFILE, cvText: DEMO_CV_TEXT, tracked: [] };
const s001 = items.find((i) => i.job.id === "sample:s-001")!;

describe("assistant", () => {
  it("prioritises five jobs with evidence links", () => {
    const a = answer("Which five jobs should I prioritise today?", ctx);
    expect(a.bullets.length).toBeLessThanOrEqual(5);
    expect(a.evidence.length).toBe(a.bullets.length);
    expect(a.evidence[0].href).toMatch(/^\/jobs\//);
  });
  it("finds a job by its title and explains the score with every component", () => {
    expect(findJobs(`why is the ${s001.job.title} at ${s001.job.company} a match`, items)[0].job.id).toBe("sample:s-001");
    const a = answer(`Why is ${s001.job.title} at ${s001.job.company} a ${s001.match.score}% match?`, ctx);
    expect(a.title).toContain(`${s001.match.score}%`);
    expect(a.bullets.filter((b) => / \/ \d+\./.test(b)).length).toBe(6);
  });
  it("prepares interview questions grounded in the CV", () => {
    const a = answer(`Prepare me for an interview at ${s001.job.company}`, ctx);
    expect(a.title).toMatch(/Interview preparation/);
    expect(a.paragraphs.join(" ")).toMatch(/only things you really did/);
  });
  it("labels salary figures as estimates", () => {
    expect(answer("What salary should I negotiate?", ctx).note).toMatch(/Estimates/);
  });
  it("falls back to help instead of guessing", () => {
    expect(answer("hello there", ctx).title).toMatch(/what I can help with/);
  });
});
