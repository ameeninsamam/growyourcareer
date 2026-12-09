import { describe, expect, it } from "vitest";
import { mapJobicyJob } from "./jobicy-source";
import { mapAdzunaResult } from "./adzuna-source";
import { htmlToText, inferSeniorityFromTitle, safeUrl } from "./normalise";
import { countryCodeFromName } from "../labels";

/**
 * These tests feed the connectors example API responses (no network needed)
 * and check that they become clean, safe Job objects.
 * The Jobicy example is the one published in Jobicy's API documentation.
 */

describe("normalise helpers", () => {
  it("turns HTML into readable plain text and removes scripts", () => {
    const html = "<p>Hello&nbsp;<b>world</b> &amp; friends</p><ul><li>One</li><li>Two</li></ul><script>alert(1)</script>";
    expect(htmlToText(html)).toBe("Hello world & friends\n• One\n• Two");
  });

  it("handles double-encoded HTML", () => {
    expect(htmlToText("&lt;p&gt;Audit &amp;amp; Risk&lt;/p&gt;")).toBe("Audit & Risk");
  });

  it("blocks dangerous links", () => {
    expect(safeUrl("javascript:alert(1)")).toBeUndefined();
    expect(safeUrl("not a url")).toBeUndefined();
    expect(safeUrl("https://example.com/job")).toBe("https://example.com/job");
  });

  it("reads seniority only from clear title words", () => {
    expect(inferSeniorityFromTitle("Senior Internal Auditor")).toBe("senior");
    expect(inferSeniorityFromTitle("Head of Finance")).toBe("director");
    expect(inferSeniorityFromTitle("Graduate Accountant")).toBe("entry");
    expect(inferSeniorityFromTitle("CFO")).toBe("executive");
    expect(inferSeniorityFromTitle("Audit Manager")).toBe("manager");
    expect(inferSeniorityFromTitle("Data Analyst")).toBe("unspecified");
  });

  it("recognises country names", () => {
    expect(countryCodeFromName("United Arab Emirates")).toBe("AE");
    expect(countryCodeFromName("USA")).toBe("US");
    expect(countryCodeFromName("Qatar")).toBe("QA");
    expect(countryCodeFromName("Europe")).toBeUndefined();
    expect(countryCodeFromName("USA, Canada")).toBeUndefined();
  });
});

describe("Jobicy connector", () => {
  // Example job object from https://github.com/Jobicy/remote-jobs-api
  const docsExample = {
    id: 123456,
    url: "https://jobicy.com/jobs/example-role",
    jobSlug: "123456-example-role",
    jobTitle: "Senior Product Designer",
    companyName: "Example Company",
    companySlug: "example-company",
    companyLogo: false,
    jobIndustry: ["Creative &amp; Design"],
    jobType: ["Full-Time"],
    jobTypeSlugs: ["full-time"],
    jobGeo: "Anywhere",
    jobLevel: "Senior",
    jobLevelSlugs: ["senior"],
    jobExcerpt: "A short summary of the role.",
    jobDescription: "<p>Complete HTML job description</p>",
    pubDate: "2026-11-30T12:00:00+00:00",
    expiryDate: "2026-12-30T23:59:59+00:00",
  };

  it("maps the documented example", () => {
    const job = mapJobicyJob(docsExample)!;
    expect(job).toMatchObject({
      id: "jobicy:123456",
      sourceName: "Jobicy",
      title: "Senior Product Designer",
      company: "Example Company",
      location: { region: "Anywhere (remote)" },
      remoteType: "remote",
      employmentType: "full_time",
      seniority: "senior",
      industry: "Creative & Design",
      description: "Complete HTML job description",
      descriptionIsExcerpt: false,
      postedAt: "2026-11-30T12:00:00.000Z",
      expiresAt: "2026-12-30T23:59:59.000Z",
      applyUrl: "https://jobicy.com/jobs/example-role",
    });
    expect(job.location.countryCode).toBeUndefined();
    expect(job.salary).toBeUndefined();
  });

  it("maps a single-country location and a salary", () => {
    const job = mapJobicyJob({
      ...docsExample,
      jobGeo: "USA",
      salaryMin: 90000,
      salaryMax: "110,000",
      salaryCurrency: "usd",
      salaryPeriod: "yearly",
    })!;
    expect(job.location.countryCode).toBe("US");
    expect(job.salary).toEqual({ min: 90000, max: 110000, currency: "USD", period: "year", isPublishedByEmployer: true });
  });

  it("ignores a salary with an unknown period instead of guessing", () => {
    expect(mapJobicyJob({ ...docsExample, salaryMin: 50, salaryCurrency: "USD", salaryPeriod: "weird" })!.salary).toBeUndefined();
  });

  it("rejects jobs with unsafe or missing links", () => {
    expect(mapJobicyJob({ ...docsExample, url: "javascript:alert(1)" })).toBeUndefined();
    expect(mapJobicyJob({ ...docsExample, pubDate: "not a date" })).toBeUndefined();
    expect(mapJobicyJob({})).toBeUndefined();
  });
});

describe("Adzuna connector", () => {
  const example = {
    id: "4912345678",
    title: "Senior <strong>Internal Auditor</strong>",
    description: "We are looking for an experienced auditor&hellip;",
    created: "2026-12-01T09:30:00Z",
    redirect_url: "https://www.adzuna.co.uk/jobs/land/ad/4912345678",
    company: { display_name: "Example Bank" },
    location: { display_name: "London, UK", area: ["UK", "London"] },
    category: { label: "Accounting & Finance Jobs" },
    salary_min: 60000,
    salary_max: 70000,
    salary_is_predicted: "1",
    contract_time: "full_time",
  };

  it("maps a result and labels predicted salaries as estimates", () => {
    const job = mapAdzunaResult(example, "gb")!;
    expect(job).toMatchObject({
      id: "adzuna:gb:4912345678",
      title: "Senior Internal Auditor",
      company: "Example Bank",
      location: { countryCode: "GB", city: "London" },
      remoteType: "unspecified",
      employmentType: "full_time",
      seniority: "senior",
      industry: "Accounting & Finance",
      description: "We are looking for an experienced auditor…",
      descriptionIsExcerpt: true,
      salary: { min: 60000, max: 70000, currency: "GBP", period: "year", isPublishedByEmployer: false },
    });
  });

  it("does not invent a city when only the country is given", () => {
    const job = mapAdzunaResult({ ...example, location: { display_name: "UK", area: ["UK"] } }, "gb")!;
    expect(job.location.city).toBeUndefined();
  });
});
