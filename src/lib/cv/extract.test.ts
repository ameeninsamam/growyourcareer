import { describe, expect, it } from "vitest";
import { makeDocx, makePdf } from "../../../test/cv-fixtures";
import { extractCvText } from "./extract";
import { detectCvFileType, safeDisplayName, tidyExtractedText } from "./file-type";

describe("detectCvFileType", () => {
  it("accepts real PDF and DOCX files", async () => {
    expect(detectCvFileType(makePdf(["Hi"]), "My CV.PDF")).toBe("pdf");
    expect(detectCvFileType(await makeDocx(["Hi"]), "cv.docx")).toBe("docx");
  });

  it("rejects files whose content doesn't match the name", async () => {
    expect(detectCvFileType(new TextEncoder().encode("MZ\x90\x00 program"), "cv.pdf")).toBeNull();
    expect(detectCvFileType(makePdf(["Hi"]), "cv.docx")).toBeNull();
    expect(detectCvFileType(await makeDocx(["Hi"]), "cv.doc")).toBeNull();
    expect(detectCvFileType(new Uint8Array(), "cv.pdf")).toBeNull();
  });
});

describe("extractCvText", () => {
  it("reads text from a PDF", async () => {
    const result = await extractCvText(makePdf(["Jane Example", "Internal Auditor (sample)", "Skills: IFRS, Excel"]), "pdf");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.text).toContain("Internal Auditor (sample)");
      expect(result.text).toContain("IFRS");
      expect(result.pageCount).toBe(1);
    }
  });

  it("reads text from a Word document", async () => {
    const result = await extractCvText(await makeDocx(["Jane Example", "Finance Manager & Controller", "", "", "", "Power BI"]), "docx");
    expect(result).toEqual({ ok: true, text: "Jane Example\n\nFinance Manager & Controller\n\nPower BI" });
  });

  it("explains damaged files instead of crashing", async () => {
    const broken = new TextEncoder().encode("%PDF-1.4 this is not really a pdf");
    const result = await extractCvText(broken, "pdf");
    expect(result.ok).toBe(false);
    const brokenDocx = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]);
    expect((await extractCvText(brokenDocx, "docx")).ok).toBe(false);
  });
});

describe("text helpers", () => {
  it("tidies whitespace and removes NUL characters", () => {
    expect(tidyExtractedText("  a\u0000b \t c\r\n\r\n\r\n\r\nd  ")).toBe("ab c\n\nd");
  });

  it("makes safe display names", () => {
    expect(safeDisplayName("C:\\Users\\me\\CV final.pdf")).toBe("CV final.pdf");
    expect(safeDisplayName("../../etc/passwd")).toBe("passwd");
    expect(safeDisplayName("bad\u0007name.pdf")).toBe("badname.pdf");
    expect(safeDisplayName("")).toBe("cv");
  });
});
