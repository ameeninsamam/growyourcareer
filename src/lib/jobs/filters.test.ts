import { describe, expect, it } from "vitest";
import { filterJobs, isExpired, parseFilters, EMPTY_FILTERS } from "./filters";
import type { Job } from "./types";

const NOW = new Date("2026-06-15T12:00:00Z");

function job(overrides: Partial<Job>): Job {
  return {
    id: "t:1",
    sourceId: "t",
    sourceName: "Test",
    sourceJobId: "1",
    title: "Internal Auditor",
    company: "Test Co",
    location: { countryCode: "AE", city: "Dubai" },
    remoteType: "hybrid",
    employmentType: "full_time",
    seniority: "senior",
    industry: "Finance & Accounting",
    description: "Risk-based audits.",
    skills: ["Internal Audit", "IFRS"],
    postedAt: "2026-06-10T00:00:00Z",
    expiresAt: "2026-07-10T00:00:00Z",
    applyUrl: "https://example.com",
    ...overrides,
  };
}

describe("parseFilters", () => {
  it("returns empty filters for empty params", () => {
    expect(parseFilters({})).toEqual(EMPTY_FILTERS);
  });

  it("reads valid values and normalises the country code", () => {
    const f = parseFilters({ q: " audit ", country: "ae", remote: "remote", salary: "1", sort: "closing_soon" });
    expect(f).toMatchObject({ q: "audit", country: "AE", remote: "remote", salaryOnly: true, sort: "closing_soon" });
  });

  it("ignores unknown values instead of crashing", () => {
    const f = parseFilters({ remote: "moon-base", seniority: "<script>", sort: "random" });
    expect(f.remote).toBe("");
    expect(f.seniority).toBe("");
    expect(f.sort).toBe("newest");
  });

  it("uses the first value when a parameter is repeated", () => {
    expect(parseFilters({ country: ["QA", "AE"] }).country).toBe("QA");
  });
});

describe("isExpired", () => {
  it("treats a past closing date as expired", () => {
    expect(isExpired(job({ expiresAt: "2026-06-01T00:00:00Z" }), NOW)).toBe(true);
  });
  it("treats an unknown closing date as open", () => {
    expect(isExpired(job({ expiresAt: undefined }), NOW)).toBe(false);
  });
});

describe("filterJobs", () => {
  const jobs = [
    job({ id: "a", title: "Internal Auditor", location: { countryCode: "AE" }, postedAt: "2026-06-10T00:00:00Z" }),
    job({ id: "b", title: "Data Analyst", skills: ["SQL"], location: { countryCode: "US" }, remoteType: "remote", salary: undefined, postedAt: "2026-06-12T00:00:00Z" }),
    job({ id: "c", title: "Finance Manager", location: { countryCode: "QA" }, salary: { min: 1, max: 2, currency: "QAR", period: "month", isPublishedByEmployer: true }, expiresAt: "2026-06-20T00:00:00Z" }),
    job({ id: "old", expiresAt: "2026-06-01T00:00:00Z" }),
  ];

  it("hides expired jobs and sorts newest first by default", () => {
    expect(filterJobs(jobs, EMPTY_FILTERS, NOW).map((j) => j.id)).toEqual(["b", "a", "c"]);
  });

  it("matches every keyword, across title and skills, case-insensitively", () => {
    expect(filterJobs(jobs, { ...EMPTY_FILTERS, q: "data sql" }, NOW).map((j) => j.id)).toEqual(["b"]);
    expect(filterJobs(jobs, { ...EMPTY_FILTERS, q: "data ifrs" }, NOW)).toHaveLength(0);
  });

  it("filters by country, remote type and salary", () => {
    expect(filterJobs(jobs, { ...EMPTY_FILTERS, country: "QA" }, NOW).map((j) => j.id)).toEqual(["c"]);
    expect(filterJobs(jobs, { ...EMPTY_FILTERS, remote: "remote" }, NOW).map((j) => j.id)).toEqual(["b"]);
    expect(filterJobs(jobs, { ...EMPTY_FILTERS, salaryOnly: true }, NOW).map((j) => j.id)).toEqual(["c"]);
  });

  it("sorts by closing date when asked", () => {
    expect(filterJobs(jobs, { ...EMPTY_FILTERS, sort: "closing_soon" }, NOW)[0].id).toBe("c");
  });
});
