import { describe, expect, it } from "vitest";
import { DEMO_CV_TEXT } from "@/lib/workspace/demo";
import { extractProfileFromCv } from "./from-cv";
import { suggestTitles } from "./titles";

const NOW = new Date("2026-12-10T00:00:00Z");

describe("extractProfileFromCv", () => {
  it("reads the demo CV", () => {
    const p = extractProfileFromCv(DEMO_CV_TEXT, NOW);
    expect(p.fullName).toBe("Demo Candidate");
    expect(p.locationCountry).toBe("QA");
    expect(p.locationCity).toBe("Doha");
    expect(p.headline).toBe("Internal Audit Manager");
    expect(p.yearsExperience).toBe(8);
    expect(p.seniority).toBe("manager");
    expect(p.roles.map((r) => r.title)).toEqual(["Internal Audit Manager", "Senior Internal Auditor"]);
    expect(p.roles[0].employer).toContain("Example Industrial Group");
    expect(p.skills).toEqual(expect.arrayContaining(["Internal audit", "IFRS", "Power BI"]));
    expect(p.education[0]).toContain("BSc Accounting");
    expect(p.certifications[0]).toContain("CIA");
    expect(p.industries).toContain("finance");
    expect(p.evidence.yearsExperience).toBeTruthy();
  });

  it("works out years from dates when the CV doesn't state them, without double counting overlaps", () => {
    const cv = `SAM LEE
sam@example.com
EXPERIENCE
Data Analyst | Acme | Jan 2018 - Dec 2020
Analyst (part-time) | Beta | 2019 - 2020
Senior Data Analyst | Gamma | 2021 - Present
EDUCATION
BSc Statistics`;
    const p = extractProfileFromCv(cv, NOW);
    expect(p.fullName).toBe("Sam Lee");
    expect(p.yearsExperience).toBe(8); // 2018–2026, overlap counted once
    expect(p.seniority).toBe("senior");
    expect(p.headline).toBe("Senior Data Analyst");
  });

  it("ignores a note in brackets after the name", () => {
    expect(extractProfileFromCv("Jane Example (sample CV)\nInternal Audit Manager, Doha, Qatar", NOW)).toMatchObject({ fullName: "Jane Example", headline: "Internal Audit Manager", locationCity: "Doha", locationCountry: "QA" });
  });

  it("returns empty values for an empty CV instead of guessing", () => {
    const p = extractProfileFromCv("", NOW);
    expect(p).toMatchObject({ fullName: "", yearsExperience: null, seniority: null, skills: [], roles: [] });
  });
});

describe("suggestTitles", () => {
  it("suggests related titles at the candidate's level, with the skills they are based on", () => {
    const s = suggestTitles({ skills: ["Internal audit", "Risk management", "Internal controls", "Compliance", "Anti-money laundering", "IFRS"], seniority: "manager", existing: ["Internal Audit Manager"] });
    const titles = s.map((x) => x.title);
    expect(titles).not.toContain("Internal Audit Manager");
    expect(titles).toEqual(expect.arrayContaining(["Risk Manager", "Compliance Manager"]));
    expect(titles).not.toContain("Internal Auditor"); // two levels below
    expect(s[0].basedOn.length).toBeGreaterThan(0);
  });

  it("suggests nothing when there isn't enough evidence", () => {
    expect(suggestTitles({ skills: ["English"], seniority: null, existing: [] })).toEqual([]);
  });
});
