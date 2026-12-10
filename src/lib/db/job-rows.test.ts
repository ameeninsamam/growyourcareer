import { describe, expect, it } from "vitest";
import { jobToRow, rowToJob } from "./job-rows";
import { formatAgo, previewText } from "../format";
import type { Job } from "../jobs/types";

const full: Job = {
  id: "jobicy:1",
  sourceId: "jobicy",
  sourceName: "Jobicy",
  sourceJobId: "1",
  title: "Internal Audit Manager",
  company: "Northwind",
  location: { countryCode: "AE", city: "Dubai", region: "United Arab Emirates" },
  remoteType: "remote",
  employmentType: "full_time",
  seniority: "manager",
  industry: "Finance",
  description: "Lead audits.\n• SOX",
  descriptionIsExcerpt: false,
  skills: ["IFRS"],
  salary: { min: 30000, max: 38000, currency: "AED", period: "month", isPublishedByEmployer: true },
  postedAt: "2026-12-01T09:00:00.000Z",
  expiresAt: "2026-12-31T00:00:00.000Z",
  applyUrl: "https://jobicy.com/jobs/1",
};

describe("job <-> database row", () => {
  it("survives a round trip unchanged", () => {
    expect(rowToJob(jobToRow(full, "2026-12-10T00:00:00.000Z"))).toEqual(full);
  });

  it("stores missing values as NULL and restores them as missing", () => {
    const minimal: Job = { ...full, location: { region: "Anywhere (remote)" }, salary: undefined, expiresAt: undefined };
    delete minimal.salary;
    delete minimal.expiresAt;
    const row = jobToRow(minimal, "2026-12-10T00:00:00.000Z");
    expect(row).toMatchObject({ country_code: null, city: null, salary: null, expires_at: null });
    expect(rowToJob(row)).toEqual(minimal);
  });

  it("normalises the date format Postgres returns", () => {
    const row = { ...jobToRow(full, "x"), posted_at: "2026-12-01T09:00:00+00:00" };
    expect(rowToJob(row).postedAt).toBe("2026-12-01T09:00:00.000Z");
  });

  it("removes characters Postgres cannot store", () => {
    expect(jobToRow({ ...full, title: "Bad\u0000Title" }, "x").title).toBe("BadTitle");
  });
});

describe("formatAgo", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  it("describes elapsed time", () => {
    expect(formatAgo("2026-12-10T11:59:40Z", now)).toBe("just now");
    expect(formatAgo("2026-12-10T11:48:00Z", now)).toBe("12 minutes ago");
    expect(formatAgo("2026-12-10T11:00:00Z", now)).toBe("1 hour ago");
    expect(formatAgo("2026-12-08T12:00:00Z", now)).toBe("2 days ago");
  });
});

describe("previewText", () => {
  it("keeps headings from running into the text", () => {
    expect(previewText("About Teleport\nDon't wait for the future.\n• SQL\n• Python")).toBe(
      "About Teleport. Don't wait for the future. SQL. Python.",
    );
  });
});
