/**
 * Splits plain CV text into sections ("SUMMARY", "EXPERIENCE", ...) so we can
 * suggest changes to the right place. Works on text extracted from PDF/DOCX.
 */

export type SectionKey = "summary" | "experience" | "education" | "skills" | "certifications" | "languages" | "other";

export type CvSection = { key: SectionKey; heading: string; start: number; end: number; lines: string[] };

const HEADINGS: [SectionKey, RegExp][] = [
  ["summary", /^(professional\s+)?(summary|profile|objective|about me|career summary|executive summary)$/i],
  ["experience", /^(professional\s+|work\s+|employment\s+|relevant\s+)?(experience|history|employment)( history)?$/i],
  ["education", /^(education|academic background|qualifications|education (and|&) training)$/i],
  ["skills", /^(key\s+|core\s+|technical\s+)?(skills|competencies|expertise|skills (and|&) competencies)$/i],
  ["certifications", /^(certifications?|licen[cs]es?( and certifications)?|professional (certifications|qualifications)|courses)$/i],
  ["languages", /^languages?$/i],
];

export const BULLET = /^\s*([-•*▪●◦–]|\d+[.)])\s+/;

export function headingKey(line: string): SectionKey | null {
  const t = line.trim().replace(/[:：]$/, "").trim();
  if (!t || t.length > 40) return null;
  for (const [key, re] of HEADINGS) if (re.test(t)) return key;
  // A short line in capitals is very likely a heading too.
  if (/^[A-Z][A-Z &/]{3,}$/.test(t) && t.split(/\s+/).length <= 4) return "other";
  return null;
}

export function splitSections(text: string): { header: string[]; sections: CvSection[] } {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const sections: CvSection[] = [];
  let header: string[] = [];
  let current: CvSection | null = null;
  lines.forEach((line, i) => {
    const key = headingKey(line);
    if (key) {
      if (current) current.end = i;
      current = { key, heading: line.trim(), start: i, end: lines.length, lines: [] };
      sections.push(current);
    } else if (current) {
      current.lines.push(line);
    } else {
      header = [...header, line];
    }
  });
  return { header, sections };
}

export function isBullet(line: string): boolean {
  return BULLET.test(line);
}

export function bulletText(line: string): string {
  return line.replace(BULLET, "").trim();
}
