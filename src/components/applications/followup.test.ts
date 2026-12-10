import { describe, expect, it } from "vitest";
import { followUpDraft } from "./followup";
import type { Application } from "@/lib/workspace/types";

const base: Application = {
  id: "a", jobId: "j", stage: "applied", appliedOn: "2026-12-01", contactName: "", contactEmail: "", followUpOn: null, notes: "", coverLetter: "",
  resumeVersionId: null, history: [], createdAt: "", updatedAt: "",
  job: { id: "j", title: "Audit Manager", company: "Acme", place: "Doha", remoteType: "onsite", sourceName: "x", applyUrl: "", postedAt: "" },
};

describe("followUpDraft", () => {
  it("uses only tracker facts and placeholders", () => {
    const d = followUpDraft(base, "");
    expect(d.body).toContain("Dear Hiring Team,");
    expect(d.body).toContain("Audit Manager position at Acme on 1 December");
    expect(d.body).toContain("[Your name]");
  });
  it("writes a thank-you after an interview, addressed to the contact", () => {
    const d = followUpDraft({ ...base, stage: "interview", contactName: "Sara Ali" }, "Sam");
    expect(d.subject).toMatch(/^Thank you/);
    expect(d.body).toContain("Dear Sara Ali,");
    expect(d.body).toContain("Sam");
  });
});
