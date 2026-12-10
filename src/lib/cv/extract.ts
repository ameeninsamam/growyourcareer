import "server-only";
import { detectCvFileType, tidyExtractedText, type CvFileType } from "./file-type";

export { detectCvFileType, type CvFileType };

export type ExtractResult =
  | { ok: true; text: string; pageCount?: number }
  | { ok: false; reason: string };

/**
 * Reads the text out of a CV file. Nothing leaves the server here: no AI is
 * involved yet, and the original file is never changed.
 */
export async function extractCvText(bytes: Uint8Array, type: CvFileType): Promise<ExtractResult> {
  try {
    if (type === "pdf") {
      const { extractText, getDocumentProxy } = await import("unpdf");
      // unpdf may take ownership of the buffer it is given, so pass a copy.
      const pdf = await getDocumentProxy(new Uint8Array(bytes));
      const { text, totalPages } = await extractText(pdf, { mergePages: true });
      return { ok: true, text: tidyExtractedText(text), pageCount: totalPages };
    }
    const mammoth = await import("mammoth");
    const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    return { ok: true, text: tidyExtractedText(value) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/password/i.test(message)) return { ok: false, reason: "This PDF is password-protected. Please upload a copy without a password." };
    return { ok: false, reason: "We couldn't read this file. It may be damaged; try saving it again as PDF or Word (.docx)." };
  }
}
