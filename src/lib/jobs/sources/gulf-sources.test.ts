import { afterEach, describe, expect, it, vi } from "vitest";
import { gulfCountries, gulfLocation } from "./gulf";
import {
  fetchBoards,
  mapAshbyJob,
  mapGreenhouseJob,
  mapLeverPosting,
  mapSmartRecruitersPosting,
  mapWorkableJob,
  parseBoards,
  summariseBoards,
  type Board,
} from "./employer-boards";
import { mapJoobleJob } from "./jooble-source";
import { employmentFromText } from "./normalise";

/**
 * Example responses written from each platform's published API format.
 * No network is used: the real services are confirmed on the live site.
 */

const board = (platform: Board["platform"], token = "acme"): Board => ({ platform, token, company: "Acme Gulf", industry: "Technology" });

describe("Gulf location detection", () => {
  it("recognises countries, cities and codes", () => {
    expect(gulfLocation("Dubai, United Arab Emirates")).toEqual({ countryCode: "AE", city: "Dubai" });
    expect(gulfLocation("Riyadh")).toEqual({ countryCode: "SA", city: "Riyadh" });
    expect(gulfLocation("Doha - Qatar")).toEqual({ countryCode: "QA", city: "Doha" });
    expect(gulfLocation("ae")).toEqual({ countryCode: "AE", city: undefined });
    expect(gulfCountries("Muscat, Oman")).toEqual(["OM"]);
  });

  it("keeps several countries as a region instead of picking one", () => {
    expect(gulfLocation("Dubai or Riyadh")).toEqual({ region: "Dubai or Riyadh" });
  });

  it("rejects places outside the Gulf, and wider regions unless allowed", () => {
    expect(gulfLocation("London, United Kingdom")).toBeUndefined();
    expect(gulfLocation("Berlin")).toBeUndefined();
    expect(gulfLocation("Remote - MENA")).toBeUndefined();
    expect(gulfLocation("Remote - MENA", { allowRegion: true })).toEqual({ region: "Remote - MENA" });
    // "Omaha" must not count as Oman, "Saudi" alone does count.
    expect(gulfLocation("Omaha, Nebraska")).toBeUndefined();
    expect(gulfLocation("Saudi")).toEqual({ countryCode: "SA", city: undefined });
  });

  it("reads employment types written in different ways", () => {
    expect(employmentFromText("Full-time")).toBe("full_time");
    expect(employmentFromText("FullTime")).toBe("full_time");
    expect(employmentFromText("Permanent")).toBe("full_time");
    expect(employmentFromText("Intern")).toBe("internship");
    expect(employmentFromText("Contract")).toBe("contract");
    expect(employmentFromText(undefined)).toBe("unspecified");
  });
});

describe("employer board connectors", () => {
  it("Greenhouse: keeps Gulf jobs, decodes the description, drops others", () => {
    const gulf = mapGreenhouseJob(board("greenhouse"), {
      id: 4012345,
      title: "Senior Internal Auditor",
      absolute_url: "https://boards.greenhouse.io/acme/jobs/4012345",
      updated_at: "2026-12-01T10:00:00-05:00",
      location: { name: "Dubai, UAE" },
      content: "&lt;p&gt;Lead &lt;strong&gt;IFRS&lt;/strong&gt; audits.&lt;/p&gt;&lt;script&gt;alert(1)&lt;/script&gt;",
    });
    expect(gulf).toMatchObject({
      id: "employers:greenhouse:acme:4012345",
      sourceId: "employers",
      sourceName: "Acme Gulf careers",
      company: "Acme Gulf",
      title: "Senior Internal Auditor",
      seniority: "senior",
      industry: "Technology",
      location: { countryCode: "AE", city: "Dubai" },
      description: "Lead IFRS audits.",
      applyUrl: "https://boards.greenhouse.io/acme/jobs/4012345",
    });
    expect(gulf!.postedAt).toBe("2026-12-01T15:00:00.000Z");
    expect(mapGreenhouseJob(board("greenhouse"), { id: 1, title: "Engineer", absolute_url: "https://x.example/1", updated_at: "2026-12-01", location: { name: "London" } })).toBeUndefined();
    // Office location can identify the Gulf when the location name doesn't
    expect(
      mapGreenhouseJob(board("greenhouse"), { id: 2, title: "Analyst", absolute_url: "https://x.example/2", updated_at: "2026-12-01", location: { name: "Hybrid" }, offices: [{ name: "Riyadh" }] })?.location,
    ).toEqual({ countryCode: "SA", city: "Riyadh" });
  });

  it("Greenhouse: rejects unsafe links", () => {
    expect(mapGreenhouseJob(board("greenhouse"), { id: 3, title: "X", absolute_url: "javascript:alert(1)", updated_at: "2026-12-01", location: { name: "Dubai" } })).toBeUndefined();
  });

  it("Lever: maps location, commitment, workplace, salary and description lists", () => {
    const job = mapLeverPosting(board("lever"), {
      id: "8f1c-22",
      text: "Finance Manager",
      hostedUrl: "https://jobs.lever.co/acme/8f1c-22",
      createdAt: Date.UTC(2026, 11, 3),
      country: "SA",
      workplaceType: "hybrid",
      categories: { location: "Riyadh", commitment: "Full-time", team: "Finance" },
      descriptionPlain: "Own monthly close.",
      lists: [{ text: "Requirements", content: "<li>CPA or ACCA</li><li>5+ years</li>" }],
      salaryRange: { min: 25000, max: 32000, currency: "sar", interval: "per-month-salary" },
    });
    expect(job).toMatchObject({
      id: "employers:lever:acme:8f1c-22",
      location: { countryCode: "SA", city: "Riyadh" },
      remoteType: "hybrid",
      employmentType: "full_time",
      seniority: "manager",
      salary: { min: 25000, max: 32000, currency: "SAR", period: "month", isPublishedByEmployer: true },
    });
    expect(job!.description).toContain("Own monthly close.");
    expect(job!.description).toContain("• CPA or ACCA");
    expect(mapLeverPosting(board("lever"), { id: "x", text: "Dev", hostedUrl: "https://jobs.lever.co/acme/x", createdAt: 1, country: "DE", categories: { location: "Berlin" } })).toBeUndefined();
  });

  it("Ashby: uses the postal address, remote flag and employment type; skips unlisted jobs", () => {
    const base = {
      id: "a1",
      title: "Data Analyst",
      location: "Abu Dhabi",
      address: { postalAddress: { addressCountry: "United Arab Emirates", addressLocality: "Abu Dhabi" } },
      employmentType: "FullTime",
      isRemote: false,
      publishedAt: "2026-12-05T08:00:00.000Z",
      jobUrl: "https://jobs.ashbyhq.com/acme/a1",
      descriptionPlain: "SQL and Power BI.",
    };
    expect(mapAshbyJob(board("ashby"), base)).toMatchObject({
      location: { countryCode: "AE", city: "Abu Dhabi" },
      employmentType: "full_time",
      remoteType: "unspecified",
      description: "SQL and Power BI.",
    });
    expect(mapAshbyJob(board("ashby"), { ...base, isListed: false })).toBeUndefined();
    expect(mapAshbyJob(board("ashby"), { ...base, location: "Remote", address: undefined, isRemote: true, secondaryLocations: [{ location: "Doha" }] })).toMatchObject({
      location: { countryCode: "QA", city: "Doha" },
      remoteType: "remote",
    });
  });

  it("SmartRecruiters: country code, public job link and full description sections", () => {
    const job = mapSmartRecruitersPosting(board("smartrecruiters", "AcmeGroup"), {
      id: "744000012345",
      name: "Retail Store Manager",
      releasedDate: "2026-12-02T09:00:00.000Z",
      company: { name: "Acme Group", identifier: "AcmeGroup" },
      location: { city: "Dubai", country: "ae", remote: false },
      typeOfEmployment: { label: "Full-time" },
      jobAd: { sections: { jobDescription: { text: "<p>Run the store.</p>" }, qualifications: { text: "<p>Retail experience.</p>" } } },
    });
    expect(job).toMatchObject({
      company: "Acme Group",
      location: { countryCode: "AE", city: "Dubai" },
      applyUrl: "https://jobs.smartrecruiters.com/AcmeGroup/744000012345",
      description: "Run the store.\n\nRetail experience.",
      descriptionIsExcerpt: false,
      employmentType: "full_time",
    });
    expect(mapSmartRecruitersPosting(board("smartrecruiters"), { id: "1", name: "X", releasedDate: "2026-12-02", location: { city: "Paris", country: "fr" } })).toBeUndefined();
  });

  it("Workable: city, country and telecommuting", () => {
    const job = mapWorkableJob(board("workable"), {
      title: "Accountant",
      shortcode: "ABC123",
      url: "https://apply.workable.com/acme/j/ABC123/",
      published_on: "2026-12-04",
      country: "Kuwait",
      city: "Kuwait City",
      telecommuting: false,
      employment_type: "Full-time",
      description: "<p>Accounts payable.</p>",
    });
    expect(job).toMatchObject({ id: "employers:workable:acme:ABC123", location: { countryCode: "KW", city: "Kuwait City" }, description: "Accounts payable." });
    expect(mapWorkableJob(board("workable"), { title: "X", shortcode: "Z", url: "https://apply.workable.com/acme/j/Z/", published_on: "2026-12-04", country: "Greece", city: "Athens" })).toBeUndefined();
  });

  it("parses the EMPLOYER_BOARDS setting and ignores invalid entries", () => {
    expect(parseBoards("greenhouse:careem:Careem, lever:acme , badplatform:x, ashby:bad/token, workable:")).toEqual([
      { platform: "greenhouse", token: "careem", company: "Careem" },
      { platform: "lever", token: "acme", company: "acme" },
    ]);
    expect(parseBoards(undefined)).toEqual([]);
  });
});

describe("fetching several employer boards", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps going when one board is missing, and reports which ones answered", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("/boards/missing/")) return new Response("Not found", { status: 404 });
      return Response.json({
        jobs: [
          { id: 1, title: "Auditor", absolute_url: "https://boards.greenhouse.io/good/jobs/1", updated_at: "2026-12-01T00:00:00Z", location: { name: "Doha, Qatar" }, content: "x" },
          { id: 2, title: "Engineer", absolute_url: "https://boards.greenhouse.io/good/jobs/2", updated_at: "2026-12-01T00:00:00Z", location: { name: "Amsterdam" }, content: "y" },
        ],
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    const { jobs, results } = await fetchBoards([board("greenhouse", "good"), board("greenhouse", "missing")]);
    expect(jobs.map((j) => j.title)).toEqual(["Auditor"]);
    expect(results).toEqual([
      { board: "greenhouse:good", ok: true, gulfJobs: 1 },
      { board: "greenhouse:missing", ok: false, gulfJobs: 0, error: "board not found" },
    ]);
    expect(summariseBoards(results)).toBe("1 of 2 employer boards answered · Gulf jobs: greenhouse:good 1 · failed: greenhouse:missing (board not found)");
    expect(fetchMock.mock.calls[0][0]).toBe("https://boards-api.greenhouse.io/v1/boards/good/jobs?content=true");
  });
});

describe("Jooble connector", () => {
  it("maps a result, keeps the salary as text and labels the snippet as an excerpt", () => {
    const job = mapJoobleJob(
      {
        id: -123456789,
        title: "Internal Audit Manager",
        location: "Dubai",
        snippet: "&nbsp;...lead the <b>internal audit</b> function...",
        salary: "AED 25,000 - 30,000 per month",
        source: "example.ae",
        type: "Full-time",
        link: "https://jooble.org/desc/-123456789",
        company: "Example Holding",
        updated: "2026-12-06T00:00:00.0000000",
      },
      "AE",
    );
    expect(job).toMatchObject({
      id: "jooble:-123456789",
      sourceName: "Jooble",
      company: "Example Holding",
      location: { countryCode: "AE", city: "Dubai" },
      employmentType: "full_time",
      seniority: "manager",
      descriptionIsExcerpt: true,
      applyUrl: "https://jooble.org/desc/-123456789",
    });
    expect(job!.salary).toBeUndefined();
    expect(job!.description).toBe("...lead the internal audit function...\n\nSalary as listed: AED 25,000 - 30,000 per month");
  });

  it("falls back to the searched country when the location text is unclear", () => {
    const job = mapJoobleJob({ id: 5, title: "Accountant", location: "Industrial Area 4", link: "https://jooble.org/desc/5", updated: "2026-12-06" }, "QA");
    expect(job!.location).toEqual({ countryCode: "QA", region: "Industrial Area 4" });
  });
});
