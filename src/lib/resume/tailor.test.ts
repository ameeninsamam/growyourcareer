import { describe, expect, it } from "vitest";
import { demoJobs } from "@/lib/jobs/sources/sample-source";
import { scoreJob } from "@/lib/matching/score";
import { detectSkills } from "@/lib/talent/skills";
import { candidateFromProfile, DEMO_CV_TEXT, DEMO_PROFILE } from "@/lib/workspace/demo";
import { atsReport } from "./ats";
import { coverLetterDraft } from "./cover-letter";
import { snapshotOf } from "@/lib/workspace/snapshot";
import { composeCv, tailorCv, userAddition } from "./tailor";
import { splitSections } from "./structure";

const now = new Date("2026-12-10T12:00:00Z");
const job = demoJobs(now).find((j) => j.id === "sample:s-001")!;
const match = scoreJob(job, candidateFromProfile(DEMO_PROFILE, DEMO_CV_TEXT));
const result = tailorCv(DEMO_CV_TEXT, DEMO_PROFILE, job, match);

describe("splitSections", () => {
  it("finds the standard CV sections", () => {
    const keys = splitSections(DEMO_CV_TEXT).sections.map((s) => s.key);
    expect(keys).toEqual(expect.arrayContaining(["summary", "experience", "education", "certifications", "skills"]));
  });
});

describe("tailorCv", () => {
  it("proposes changes but never applies them by itself", () => {
    expect(result.changes.length).toBeGreaterThan(0);
    expect(result.changes.every((c) => c.status === "pending")).toBe(true);
    expect(composeCv(DEMO_CV_TEXT, result.changes)).toBe(DEMO_CV_TEXT.trim());
  });

  it("never introduces a skill that isn't already in the CV", () => {
    const before = new Set(detectSkills(DEMO_CV_TEXT));
    const allApproved = result.changes.map((c) => ({ ...c, status: "approved" as const }));
    const after = detectSkills(composeCv(DEMO_CV_TEXT, allApproved));
    expect(after.filter((s) => !before.has(s))).toEqual([]);
  });

  it("reordering keeps exactly the same words (nothing added or dropped)", () => {
    const reorders = result.changes.filter((c) => c.kind === "skills" || c.kind === "reorder");
    expect(reorders.length).toBeGreaterThan(0);
    const bag = (t: string) => t.toLowerCase().match(/[a-z0-9()]+/g)!.sort().join(" ");
    const out = composeCv(DEMO_CV_TEXT, reorders.map((c) => ({ ...c, status: "approved" as const })));
    expect(bag(out)).toBe(bag(DEMO_CV_TEXT));
  });

  it("every proposal states a reason and the related job requirement", () => {
    for (const c of result.changes) {
      expect(c.reason.length).toBeGreaterThan(10);
      expect(c.requirement.length).toBeGreaterThan(3);
    }
  });

  it("rewrites 'Responsible for managing' without changing the rest", () => {
    const cv = "EXPERIENCE\nManager, Acme · 2020–2024\n- Responsible for managing the audit plan for 3 regions.\n- Another line.";
    const r = tailorCv(cv, DEMO_PROFILE, job, match);
    const w = r.changes.find((c) => c.kind === "wording")!;
    expect(w.proposed).toBe("Managed the audit plan for 3 regions.");
    expect(composeCv(cv, [{ ...w, status: "approved" }])).toContain("- Managed the audit plan for 3 regions.");
  });

  it("rejected changes never reach the final CV", () => {
    const rejected = result.changes.map((c) => ({ ...c, status: "rejected" as const }));
    expect(composeCv(DEMO_CV_TEXT, rejected)).toBe(DEMO_CV_TEXT.trim());
  });

  it("adds a user-confirmed skill in the user's own words", () => {
    const add = userAddition("SAP", "used SAP FI for month-end reporting at Example Bank", "required");
    const out = composeCv(DEMO_CV_TEXT, [add]);
    expect(out).toContain("- SAP: used SAP FI for month-end reporting at Example Bank");
  });
});

describe("atsReport", () => {
  it("explains each check and counts vacancy skills", () => {
    const r = atsReport(DEMO_CV_TEXT, result.keywords);
    expect(r.checks.find((c) => c.label === "Email address")?.status).toBe("fail");
    expect(r.keywordCoverage.total).toBe(result.keywords.length);
    expect(r.keywordCoverage.found).toBeLessThanOrEqual(r.keywordCoverage.total);
  });
});

describe("coverLetterDraft", () => {
  it("leaves unknowns as prompts for the user", () => {
    const letter = coverLetterDraft(DEMO_PROFILE, snapshotOf(job, match), match);
    expect(letter).toContain(job.company);
    expect(letter).toMatch(/\[Add one specific achievement/);
    expect(letter).toMatch(/\[Say in one or two sentences why/);
  });
});
