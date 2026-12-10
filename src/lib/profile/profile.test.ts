import { describe, expect, it } from "vitest";
import { EMPTY_PROFILE, parseCountries, parseProfileForm, profileCompleteness, profileToRow, rowToProfile, splitList } from "./profile";

function form(fields: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
}

describe("splitList", () => {
  it("splits by lines and commas, trims bullets, removes blanks and repeats", () => {
    expect(splitList("• IFRS, excel\n- Excel\n\n  Power   BI ;")).toEqual(["IFRS", "excel", "Power BI"]);
  });
  it("can keep commas inside items", () => {
    expect(splitList("BSc Accounting, Qatar University\nCPA", { commas: false })).toEqual(["BSc Accounting, Qatar University", "CPA"]);
  });
  it("limits item count and length", () => {
    expect(splitList("a,b,c", { maxItems: 2 })).toEqual(["a", "b"]);
    expect(splitList("abcdef", { maxLength: 3 })).toEqual(["abc"]);
  });
});

describe("parseCountries", () => {
  it("understands names, common short forms and codes", () => {
    expect(parseCountries("Qatar, UAE\nKSA, gb, Qatar")).toEqual({ codes: ["QA", "AE", "SA", "GB"], unknown: [] });
  });
  it("reports names it doesn't know", () => {
    expect(parseCountries("Qatar, Atlantis")).toEqual({ codes: ["QA"], unknown: ["Atlantis"] });
  });
});

describe("parseProfileForm", () => {
  it("cleans a valid form", () => {
    const r = parseProfileForm(
      form({
        fullName: "  Jane   Example ",
        headline: "Internal Audit Manager",
        locationCountry: "Qatar",
        locationCity: "Doha",
        yearsExperience: "7,5",
        summary: "Line one\r\nLine two",
        skills: "internal auditing, MS Excel, Excel, Underwater basket weaving",
        targetTitles: "Audit Manager\nRisk Manager",
        preferredCountries: "Qatar, UAE",
        remotePreference: "hybrid",
        education: "BSc Accounting, Qatar University",
        certifications: "CIA\nCPA",
        seniority: "manager",
        salaryExpectation: "25,000",
        salaryCurrency: "qar",
        salaryPeriod: "month",
      }),
    );
    expect(r.ok).toBe(true);
    expect(r.profile).toEqual({
      fullName: "Jane Example",
      headline: "Internal Audit Manager",
      locationCountry: "QA",
      locationCity: "Doha",
      yearsExperience: 7.5,
      summary: "Line one\nLine two",
      skills: ["Internal audit", "Microsoft Excel", "Underwater basket weaving"],
      targetTitles: ["Audit Manager", "Risk Manager"],
      preferredCountries: ["QA", "AE"],
      remotePreference: "hybrid",
      education: ["BSc Accounting, Qatar University"],
      certifications: ["CIA", "CPA"],
      industries: [],
      seniority: "manager",
      salaryExpectation: 25000,
      salaryCurrency: "QAR",
      salaryPeriod: "month",
    });
  });

  it("reads industries and rejects unknown ones", () => {
    const f = form({});
    f.append("industries", "finance");
    f.append("industries", "made-up");
    const r = parseProfileForm(f);
    expect(r.profile.industries).toEqual(["finance"]);
  });

  it("needs a currency when a salary is given", () => {
    const r = parseProfileForm(form({ salaryExpectation: "abc" }));
    expect(r.ok).toBe(false);
    const r2 = parseProfileForm(form({ salaryExpectation: "5000" }));
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.errors.salaryCurrency).toBeDefined();
  });

  it("accepts an empty form", () => {
    expect(parseProfileForm(form({}))).toEqual({ ok: true, profile: EMPTY_PROFILE });
  });

  it("explains problems instead of saving bad data", () => {
    const r = parseProfileForm(form({ yearsExperience: "-3", locationCountry: "Qatar, UAE", preferredCountries: "Narnia", remotePreference: "moon" }));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(Object.keys(r.errors).sort()).toEqual(["locationCountry", "preferredCountries", "yearsExperience"]);
      expect(r.profile.remotePreference).toBe("any");
    }
  });
});

describe("row conversion and completeness", () => {
  it("round-trips through the database shape", () => {
    const p = { ...EMPTY_PROFILE, fullName: "A", yearsExperience: 3, skills: ["SQL"] };
    expect(rowToProfile({ ...profileToRow(p), years_experience: "3.0" })).toEqual(p);
    expect(rowToProfile(null)).toEqual(EMPTY_PROFILE);
  });
  it("lists what is missing", () => {
    expect(profileCompleteness(EMPTY_PROFILE).percent).toBe(0);
    const full = { ...EMPTY_PROFILE, fullName: "A", headline: "B", locationCountry: "QA", yearsExperience: 1, skills: ["a", "b", "c"], targetTitles: ["x"], summary: "s" };
    expect(profileCompleteness(full)).toEqual({ percent: 100, missing: [] });
  });
});
