import { describe, expect, it } from "vitest";
import { factCheck } from "./fact-check";
import type { ResumeChange } from "@/lib/workspace/types";

const master = `JANE DOE
EXPERIENCE
Internal Auditor, Example Co, Doha · 2019–present
- Led audits of 12 departments using IFRS and Excel.
CERTIFICATIONS
CIA`;

const change = (p: Partial<ResumeChange>): ResumeChange => ({ id: "x", kind: "wording", section: "", original: "", proposed: "", reason: "", requirement: "", status: "approved", ...p });

describe("factCheck", () => {
  it("passes an unchanged CV", () => {
    const r = factCheck(master, master, []);
    expect(r.problems).toBe(0);
  });

  it("flags new skills, figures, dates and certifications", () => {
    const final = master
      .replace("12 departments", "15 departments, saving 30%")
      .replace("IFRS and Excel", "IFRS, Excel and Python")
      .replace("2019–present", "2017–present")
      .replace("CIA", "CIA, CPA");
    const r = factCheck(master, final, []);
    const fails = r.items.filter((i) => i.status === "fail").map((i) => i.label);
    expect(fails).toEqual(expect.arrayContaining(["Skills not in your master CV", "Figures not in your master CV", "Job titles, employers or dates changed", "Qualifications not in your master CV"]));
    expect(r.items.find((i) => i.label.startsWith("Skills"))!.detail).toContain("Python");
    expect(r.items.find((i) => i.label.startsWith("Figures"))!.detail).toMatch(/15.*30%/);
  });

  it("accepts skills the user added in their own words, but asks them to double-check", () => {
    const final = `${master}\nPython: used for audit scripts`;
    const r = factCheck(master, final, [change({ kind: "addition", proposed: "Python: used for audit scripts", edited: true })]);
    expect(r.problems).toBe(0);
    expect(r.warnings).toBe(1);
  });

  it("accepts facts the user confirmed in their profile", () => {
    const final = master.replace("JANE DOE", "JANE DOE\nInternal Auditor with 17 years of experience in Python.");
    expect(factCheck(master, final, []).problems).toBe(2);
    expect(factCheck(master, final, [], "", "Skills: Python. 17 years of experience.").problems).toBe(0);
  });

  it("checks the cover letter for placeholders and claims", () => {
    const r = factCheck(master, master, [], "Dear [Hiring manager], I cut costs by 40% using SAP.");
    const labels = r.items.map((i) => i.label);
    expect(labels.some((l) => l.includes("[bracketed]"))).toBe(true);
    expect(r.items.find((i) => i.label.includes("not in your CV"))!.detail).toMatch(/SAP.*40%/);
  });
});
