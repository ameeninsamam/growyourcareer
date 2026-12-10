/** Helpers for CV files that don't need a server (so they can be unit-tested). */

export type CvFileType = "pdf" | "docx";

export const CV_MIME: Record<CvFileType, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

/** Vercel rejects requests above 4.5 MB, so CVs are capped at 4 MB. */
export const MAX_CV_BYTES = 4 * 1024 * 1024;
export const MAX_CVS_PER_USER = 10;
export const MAX_EXTRACTED_CHARS = 200_000;

/**
 * Decides the type from the file's actual content (its first bytes), not just
 * the name, so a renamed program can't be uploaded as a "CV".
 */
export function detectCvFileType(bytes: Uint8Array, fileName: string): CvFileType | null {
  const name = fileName.toLowerCase();
  const head = String.fromCharCode(...bytes.slice(0, 5));
  if (head === "%PDF-" && name.endsWith(".pdf")) return "pdf";
  // .docx files are ZIP archives, which start with "PK\x03\x04".
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04 && name.endsWith(".docx")) return "docx";
  return null;
}

/** Normalises whitespace and removes characters the database can't store. */
export function tidyExtractedText(text: string): string {
  return text
    .replace(/\u0000/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_EXTRACTED_CHARS);
}

/** A safe file name for display: no folders, no control characters, max 255 chars. */
export function safeDisplayName(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? "cv";
  const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return (cleaned || "cv").slice(-255);
}
