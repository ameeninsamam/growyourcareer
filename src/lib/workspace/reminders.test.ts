import { describe, expect, it } from "vitest";
import { addDays, autoFollowUp } from "./reminders";

const today = "2026-12-10";

describe("autoFollowUp", () => {
  it("sets a reminder a week after applying", () => {
    expect(autoFollowUp({ from: "ready", to: "applied", current: null, today })).toBe("2026-12-17");
  });
  it("sets a thank-you reminder two days after an interview", () => {
    expect(autoFollowUp({ from: "applied", to: "interview", current: "2026-12-01", today })).toBe("2026-12-12");
  });
  it("keeps a future date the user chose", () => {
    expect(autoFollowUp({ from: "applied", to: "interview", current: "2026-12-20", today })).toBeUndefined();
  });
  it("respects a date set in the same change", () => {
    expect(autoFollowUp({ from: "ready", to: "applied", current: null, today, requested: "2026-12-30" })).toBeUndefined();
  });
  it("clears reminders when the process has ended", () => {
    expect(autoFollowUp({ from: "interview", to: "rejected", current: "2026-12-12", today })).toBeNull();
  });
  it("leaves early stages alone", () => {
    expect(autoFollowUp({ from: "interested", to: "cv_tailored", current: null, today })).toBeUndefined();
  });
  it("adds days across month ends", () => {
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
  });
});
