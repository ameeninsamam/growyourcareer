import { describe, expect, it } from "vitest";
import type { Job } from "@/lib/jobs/types";
import { analyseJob } from "./requirements";
import { scoreJob, type Candidate } from "./score";
import { stem, titleStems } from "./text";

const job = (over: Partial<Job> = {}): Job => ({
  id: `t:${Math.random()}`,
  sourceId: "t",
  sourceName: "Test",
  sourceJobId: "1",
  title: "Senior Internal Auditor",
  company: "Example Co",
  location: { countryCode: "QA", city: "Doha" },
  remoteType: "hybrid",
  employmentType: "full_time",
  seniority: "senior",
  industry: "Finance & Accounting",
  description: [
    "Plan and deliver risk-based internal audits across finance and procurement.",
    "Evaluate internal controls and report findings to the audit committee.",
    "Requirements:",
    "5+ years of internal audit experience.",
    "Strong IFRS knowledge and advanced Excel.",
    "Nice to have:",
    "Power BI dashboards.",
  ].join("\n"),
  skills: [],
  postedAt: new Date().toISOString(),
  applyUrl: "https://example.com/1",
  ...over,
});

const jane: Candidate = {
  skills: ["Internal audit", "IFRS", "Microsoft Excel", "Internal controls"],
  cvText:
    "Senior internal auditor. Planned and delivered risk-based internal audits of finance and procurement; evaluated internal controls; reported findings to the audit committee.",
  headline: "Senior Internal Auditor",
  summary: "",
  targetTitles: ["Internal Auditor", "Audit Manager"],
  yearsExperience: 7,
  seniority: "senior",
  industries: ["finance"],
  countryCode: "QA",
  preferredCountries: ["QA", "AE"],
  remotePreference: "any",
};

describe("text helpers", () => {
  it("stems related words to the same root", () => {
    expect(stem("auditor")).toBe(stem("auditing"));
    expect(stem("audits")).toBe("audit");
    expect(stem("accountant")).toBe(stem("accounting"));
  });
  it("ignores seniority words in titles", () => {
    expect(titleStems("Senior Internal Auditor (m/f/d)")).toEqual(["intern", "audit"]) // "internal" stems to "intern"; both sides are stemmed the same way;
  });
});

describe("analyseJob", () => {
  it("separates required, mentioned and preferred skills, and reads years", () => {
    const r = analyseJob(job());
    const by = Object.fromEntries(r.skills.map((s) => [s.name, s.importance]));
    expect(by["IFRS"]).toBe("required");
    expect(by["Microsoft Excel"]).toBe("required");
    expect(by["Internal audit"]).toBe("required");
    expect(by["Power BI"]).toBe("preferred");
    expect(by["Internal controls"]).toBe("mentioned");
    expect(r.minYears).toBe(5);
    expect(r.seniority).toBe("senior");
  });

  it("quotes eligibility restrictions from the advert", () => {
    const r = analyseJob(job({ description: "Qatari nationals only. Fluent in Arabic required. No visa sponsorship." }));
    expect(r.eligibility.map((e) => e.kind).sort()).toEqual(["language", "nationality", "no_sponsorship"]);
    expect(r.eligibility.find((e) => e.kind === "nationality")?.quote).toBe("Qatari nationals only");
    expect(r.eligibility.find((e) => e.kind === "language")?.language).toBe("Arabic");
  });
});

describe("scoreJob", () => {
  it("rates a well-evidenced fit as a strong match with reasons", () => {
    const r = scoreJob(job(), jane);
    expect(r.score).toBeGreaterThanOrEqual(80);
    expect(r.band).toBe("strong");
    expect(r.components.reduce((s, c) => s + c.max, 0)).toBe(100);
    expect(r.missingRequired).toEqual([]);
    expect(r.missingPreferred).toContain("Power BI"); // "dashboards" also counts as Data visualisation
    expect(r.reasons.join(" ")).toMatch(/7 years/);
  });

  it("never calls it strong when a required skill is missing", () => {
    const r = scoreJob(job(), { ...jane, skills: ["Internal audit", "Microsoft Excel", "Internal controls"], cvText: jane.cvText });
    expect(r.missingRequired).toEqual(["IFRS"]);
    expect(r.band).not.toBe("strong");
    expect(r.gaps.join(" ")).toMatch(/Required in the advert.*IFRS/);
  });

  it("counts a skill only with evidence from the profile or CV", () => {
    const r = scoreJob(job(), { ...jane, skills: [], cvText: "Internal audit work with IFRS." });
    const evidence = Object.fromEntries(r.matchedSkills.map((s) => [s.name, s.evidence]));
    expect(evidence).toEqual({ "Internal audit": "cv", IFRS: "cv" });
    expect(r.missingRequired).toContain("Microsoft Excel");
  });

  it("does not give full marks for things the advert doesn't state", () => {
    const vague = job({ description: "Join our team.", title: "Specialist", seniority: "unspecified", industry: "" });
    const r = scoreJob(vague, jane);
    const c = Object.fromEntries(r.components.map((x) => [x.key, x]));
    expect(c.skills.score).toBeLessThan(c.skills.max);
    expect(c.seniority.score).toBeLessThan(c.seniority.max);
    expect(c.industry.score).toBeLessThan(c.industry.max);
  });

  it("flags eligibility concerns and caps the band", () => {
    const r = scoreJob(job({ description: job().description + "\nQatari nationals only." }), jane);
    expect(r.concerns[0]).toMatch(/nationality restriction.*Qatari nationals only/);
    expect(r.band).not.toBe("strong");
  });

  it("skips a language concern when the candidate has the language", () => {
    const withArabic = job({ description: "Fluent in Arabic required. Internal audit." });
    expect(scoreJob(withArabic, jane).concerns.length).toBe(1);
    expect(scoreJob(withArabic, { ...jane, skills: [...jane.skills, "Arabic"] }).concerns.length).toBe(0);
  });

  it("scores an unrelated job low", () => {
    const dev = job({
      title: "Senior Frontend Developer",
      industry: "Software Development",
      description: "Requirements: 5+ years of React and TypeScript. Build web applications with Next.js and GraphQL.",
      location: { region: "Anywhere" },
      remoteType: "remote",
    });
    const r = scoreJob(dev, jane);
    expect(r.score).toBeLessThan(50);
    expect(r.band).toBe("unsuitable");
  });

  it("reflects location preferences and published salary", () => {
    const abroad = scoreJob(job({ location: { countryCode: "GB", city: "London" } }), jane);
    expect(abroad.gaps.join(" ")).toMatch(/United Kingdom is not one of your preferred countries/);
    const low = scoreJob(
      job({ salary: { min: 10000, max: 12000, currency: "QAR", period: "month", isPublishedByEmployer: true } }),
      { ...jane, salaryExpectation: { amount: 25000, currency: "QAR", period: "month" } },
    );
    expect(low.gaps.join(" ")).toMatch(/below your expectation/);
  });

  it("marks thin profiles as low confidence", () => {
    expect(scoreJob(job(), { ...jane, skills: [], cvText: "" }).confidence).toBe("low");
  });
});
