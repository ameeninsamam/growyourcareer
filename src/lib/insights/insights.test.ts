import { describe, expect, it } from "vitest";
import { demoJobs } from "@/lib/jobs/sources/sample-source";
import { scoreJob } from "@/lib/matching/score";
import { candidateFromProfile, DEMO_CV_TEXT, DEMO_PROFILE } from "@/lib/workspace/demo";
import { buildInsights } from "./insights";

const now = new Date("2026-12-10T12:00:00Z");
const cand = candidateFromProfile(DEMO_PROFILE, DEMO_CV_TEXT);
const items = demoJobs(now).map((job) => ({ job, match: scoreJob(job, cand) }));

describe("buildInsights", () => {
  const ins = buildInsights(items, DEMO_PROFILE.skills, DEMO_CV_TEXT);

  it("bases insights on a stated number of vacancies", () => {
    expect(ins.basis).toBeGreaterThan(0);
    expect(ins.basis).toBeLessThanOrEqual(items.length);
  });

  it("counts in-demand skills from vacancies, never above the basis", () => {
    expect(ins.inDemand.length).toBeGreaterThan(0);
    for (const s of ins.inDemand) expect(s.count).toBeLessThanOrEqual(ins.basis);
  });

  it("only benchmarks salaries published by employers, with at least 3 per currency", () => {
    for (const s of ins.salaries) {
      expect(s.count).toBeGreaterThanOrEqual(3);
      expect(s.low).toBeLessThanOrEqual(s.median);
      expect(s.median).toBeLessThanOrEqual(s.high);
    }
  });

  it("never tells the user to claim a missing skill without the honesty caveat", () => {
    for (const t of ins.tips.filter((t) => t.kind === "evidence")) expect(t.text).toMatch(/If you genuinely have it/);
  });

  it("handles an empty job list", () => {
    const empty = buildInsights([], [], "");
    expect(empty).toMatchObject({ basis: 0, inDemand: [], missing: [], countries: [], salaries: [], tips: [] });
  });
});
