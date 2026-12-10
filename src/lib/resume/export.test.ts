import { describe, expect, it } from "vitest";
import { DEMO_CV_TEXT } from "@/lib/workspace/demo";
import { safeFilename, toBlocks } from "./export";

describe("toBlocks", () => {
  it("recognises name, headings and bullets", () => {
    const b = toBlocks(DEMO_CV_TEXT);
    expect(b[0]).toEqual({ type: "name", text: "DEMO CANDIDATE (fictional)" });
    expect(b.filter((x) => x.type === "heading").map((x) => x.text)).toEqual(expect.arrayContaining(["EXPERIENCE", "EDUCATION", "SKILLS"]));
    expect(b.filter((x) => x.type === "bullet").length).toBe(6);
  });
  it("makes safe file names", () => {
    expect(safeFilename('CV – Audit/Manager: "Acme"')).toBe("CV Audit Manager Acme");
  });
});
