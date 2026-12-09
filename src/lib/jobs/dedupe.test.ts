import { describe, expect, it } from "vitest";
import { dedupeJobs, normaliseCompany, normaliseTitle } from "./dedupe";
import type { Job } from "./types";

function job(o: Partial<Job>): Job {
  return {
    id: "x:1", sourceId: "x", sourceName: "X", sourceJobId: "1",
    title: "Senior Accountant", company: "Acme Ltd", location: { countryCode: "GB", city: "London" },
    remoteType: "hybrid", employmentType: "full_time", seniority: "senior", industry: "Finance",
    description: "Short.", skills: [], postedAt: "2026-12-01T00:00:00Z", applyUrl: "https://x.example/1",
    ...o,
  };
}

describe("normalisation", () => {
  it("ignores company suffixes, case and punctuation", () => {
    expect(normaliseCompany("ACME Ltd.")).toBe(normaliseCompany("Acme"));
    expect(normaliseCompany("Gulf Star Trading W.L.L.")).toBe(normaliseCompany("Gulf Star Trading"));
  });

  it("ignores gender markers, work-arrangement notes and abbreviations", () => {
    expect(normaliseTitle("Sr. Accountant (m/f/d)")).toBe(normaliseTitle("Senior Accountant"));
    expect(normaliseTitle("Senior Accountant - Remote")).toBe(normaliseTitle("Senior Accountant"));
  });

  it("keeps genuinely different titles apart", () => {
    expect(normaliseTitle("Senior Accountant")).not.toBe(normaliseTitle("Junior Accountant"));
  });
});

describe("dedupeJobs", () => {
  it("merges the same vacancy from two sources and keeps the most complete one", () => {
    const a = job({ id: "a:1", sourceName: "A", applyUrl: "https://a.example/1", postedAt: "2026-12-03T00:00:00Z" });
    const b = job({
      id: "b:9", sourceName: "B", title: "Sr Accountant (m/f/d)", company: "ACME Limited",
      applyUrl: "https://b.example/9", postedAt: "2026-12-01T00:00:00Z",
      salary: { min: 1, max: 2, currency: "GBP", period: "year", isPublishedByEmployer: true },
    });
    const { jobs, duplicatesRemoved } = dedupeJobs([a, b]);
    expect(duplicatesRemoved).toBe(1);
    expect(jobs).toHaveLength(1);
    expect(jobs[0].id).toBe("b:9"); // has a salary, so it is more complete
    expect(jobs[0].postedAt).toBe("2026-12-01T00:00:00Z"); // earliest date wins
    expect(jobs[0].alsoListedOn).toEqual([{ sourceName: "A", url: "https://a.example/1" }]);
  });

  it("does not merge the same title at different companies or countries", () => {
    const { jobs } = dedupeJobs([
      job({ id: "1" }),
      job({ id: "2", company: "Other Co" }),
      job({ id: "3", location: { countryCode: "AE" } }),
    ]);
    expect(jobs).toHaveLength(3);
  });
});
