import { detectSkills } from "@/lib/talent/skills";
import type { KeywordStatus } from "./tailor";
import { isBullet, splitSections } from "./structure";

/**
 * A transparent ATS-READABILITY CHECKLIST.
 * Real applicant tracking systems each work differently and their scoring is private;
 * this does not reproduce any of them. It checks things that commonly help any system
 * (and a human) read a CV, and shows how many of the vacancy's skills appear in it.
 */

export type Check = { label: string; status: "pass" | "warn" | "fail"; detail: string };

export type AtsReport = { checks: Check[]; keywordCoverage: { found: number; total: number; requiredFound: number; requiredTotal: number }; passed: number };

export function atsReport(text: string, keywords: KeywordStatus[]): AtsReport {
  const checks: Check[] = [];
  const { sections } = splitSections(text);
  const has = (k: string) => sections.some((s) => s.key === k);
  const words = text.split(/\s+/).filter(Boolean).length;
  const lines = text.split("\n");

  checks.push(
    /[\w.+-]+@[\w-]+\.[\w.]+/.test(text)
      ? { label: "Email address", status: "pass", detail: "Found." }
      : { label: "Email address", status: "fail", detail: "No email address found. Add one near the top." },
  );
  checks.push(
    /(\+?\d[\d\s().-]{7,}\d)/.test(text)
      ? { label: "Phone number", status: "pass", detail: "Found." }
      : { label: "Phone number", status: "warn", detail: "No phone number found." },
  );
  const missingHeadings = ["experience", "education", "skills"].filter((k) => !has(k));
  checks.push(
    missingHeadings.length === 0
      ? { label: "Standard section headings", status: "pass", detail: "Experience, Education and Skills headings found." }
      : { label: "Standard section headings", status: "warn", detail: `Couldn't find: ${missingHeadings.join(", ")}. Plain headings like "Experience" are easiest to read automatically.` },
  );
  checks.push(
    words < 250
      ? { label: "Length", status: "warn", detail: `${words} words: quite short. Most professional CVs are 400–1,000 words.` }
      : words > 1400
        ? { label: "Length", status: "warn", detail: `${words} words: long. Consider trimming older or less relevant detail.` }
        : { label: "Length", status: "pass", detail: `${words} words.` },
  );
  const bullets = lines.filter(isBullet).length;
  checks.push(
    bullets >= 4
      ? { label: "Bullet points", status: "pass", detail: `${bullets} bullet points make achievements easy to scan.` }
      : { label: "Bullet points", status: "warn", detail: "Few or no bullet points. Listing achievements as bullets helps readability." },
  );
  const longLines = lines.filter((l) => l.split(/\s+/).length > 45).length;
  checks.push(
    longLines === 0
      ? { label: "Paragraph length", status: "pass", detail: "No very long paragraphs." }
      : { label: "Paragraph length", status: "warn", detail: `${longLines} paragraph${longLines === 1 ? " is" : "s are"} over 45 words. Shorter lines are easier to read.` },
  );
  checks.push(
    /\b(19|20)\d{2}\b/.test(text)
      ? { label: "Dates", status: "pass", detail: "Employment dates found." }
      : { label: "Dates", status: "warn", detail: "No years found. Add dates to each role." },
  );
  const odd = text.match(/[^\x00-ɏ؀-ۿ\s€£¥₹•–—‘’“”·▪●◦]/gu)?.length ?? 0;
  checks.push(
    odd > 5
      ? { label: "Special characters", status: "warn", detail: `${odd} unusual symbols or emoji found. Some systems read these as gibberish.` }
      : { label: "Special characters", status: "pass", detail: "No problematic symbols." },
  );

  const present = new Set(detectSkills(text));
  const found = keywords.filter((k) => present.has(k.name)).length;
  const required = keywords.filter((k) => k.importance === "required");
  const requiredFound = required.filter((k) => present.has(k.name)).length;
  if (keywords.length) {
    checks.push({
      label: "Vacancy skills in CV",
      status: found / keywords.length >= 0.6 && requiredFound === required.length ? "pass" : found / keywords.length >= 0.3 ? "warn" : "fail",
      detail: `${found} of ${keywords.length} skills named in the vacancy appear in this CV${required.length ? ` (${requiredFound} of ${required.length} required)` : ""}.`,
    });
  }
  return {
    checks,
    keywordCoverage: { found, total: keywords.length, requiredFound, requiredTotal: required.length },
    passed: checks.filter((c) => c.status === "pass").length,
  };
}
