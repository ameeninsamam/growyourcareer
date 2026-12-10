import { describe, expect, it } from "vitest";
import { SKILLS, canonicalSkill, detectSkills } from "./skills";

describe("detectSkills", () => {
  it("finds skills written in different ways", () => {
    const text = "Led internal auditing for 5 years. Advanced Excel, Power BI dashboards. IFRS reporting; month end close.";
    expect(detectSkills(text)).toEqual(
      expect.arrayContaining(["Internal audit", "Microsoft Excel", "Power BI", "IFRS", "Month-end close", "Data visualisation"]),
    );
  });

  it("ignores ordinary words that look like skill names", () => {
    const text = "I excel at teamwork and go the extra mile. Add 5 ml. Google products. Wore sox. A lean year. Rusty swift reactions.";
    const found = detectSkills(text);
    for (const name of ["Microsoft Excel", "Go", "Machine learning", "SOX compliance", "Lean Six Sigma", "Rust", "Swift", "React"]) {
      expect(found).not.toContain(name);
    }
  });

  it("matches symbols and acronyms exactly", () => {
    expect(detectSkills("Built APIs in C# and C++ on AWS; SOX testing; Go and R")).toEqual(
      expect.arrayContaining(["C#", "C++", "AWS", "SOX compliance", "Go", "R"]),
    );
    expect(detectSkills("Tools: Java, JavaScript")).toEqual(expect.arrayContaining(["Java", "JavaScript"]));
    expect(detectSkills("JavaScript only")).not.toContain("Java");
  });

  it("returns nothing for empty text", () => {
    expect(detectSkills("")).toEqual([]);
  });

  it("has no duplicate skill names", () => {
    const names = SKILLS.map((s) => s.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("canonicalSkill", () => {
  it("maps known spellings to one name and keeps unknown ones", () => {
    expect(canonicalSkill("  ms   excel ")).toBe("Microsoft Excel");
    expect(canonicalSkill("internal auditing")).toBe("Internal audit");
    expect(canonicalSkill("Excel")).toBe("Microsoft Excel");
    expect(canonicalSkill("Underwater basket weaving")).toBe("Underwater basket weaving");
    expect(canonicalSkill("   ")).toBe("");
  });
});
