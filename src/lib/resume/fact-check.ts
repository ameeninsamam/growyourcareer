import { detectSkills } from "@/lib/talent/skills";
import type { ResumeChange } from "@/lib/workspace/types";

/**
 * Factual-accuracy check: compares the tailored CV and cover letter with the
 * master CV and flags anything that isn't backed by it. Text the user wrote
 * themselves (their additions and their own edits) counts as their own evidence,
 * but is listed so they can double-check it.
 */

export type FactCheckItem = { status: "pass" | "warn" | "fail"; label: string; detail: string };
export type FactCheckReport = { items: FactCheckItem[]; problems: number; warnings: number };

const NUMBER = /(?:[$€£]|\b(?:QAR|AED|SAR|USD|EUR|GBP|KWD|OMR|BHD)\s?)?\d[\d,.]*\s?(?:%|k\b|m\b|million|billion|bn)?/gi;
const RANGE_LINE = /(19|20)\d{2}\s*(?:–|—|-|to)\s*((19|20)\d{2}|present|current)/i;
const CERTS = /\b(CIA|CPA|ACCA|CMA|CFA|CISA|CISM|CISSP|CRMA|CFE|PMP|PRINCE2|ACA|FCCA|CIMA|CIPD|ITIL)\b/g;

function numbersIn(text: string): Set<string> {
  const out = new Set<string>();
  for (const m of text.match(NUMBER) ?? []) {
    const n = m.replace(/[\s,]/g, "").toLowerCase();
    if (/^\d$/.test(n)) continue; // single digits (bullet numbers, "1 team") are too noisy to judge
    out.add(n);
  }
  return out;
}

const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

/**
 * @param profileEvidence facts the user typed or confirmed in their profile (skills, years,
 *   headline, qualifications). They are the user's own statements, so they count as evidence.
 */
export function factCheck(master: string, finalCv: string, changes: ResumeChange[], coverLetter = "", profileEvidence = ""): FactCheckReport {
  const yours = changes.filter((c) => c.status === "approved" && (c.kind === "addition" || c.edited)).map((c) => c.proposed);
  const source = [master, profileEvidence, ...yours].join("\n");
  const items: FactCheckItem[] = [];

  // 1. Skills
  const sourceSkills = new Set(detectSkills(source));
  const newSkills = detectSkills(finalCv).filter((s) => !sourceSkills.has(s));
  items.push(
    newSkills.length
      ? { status: "fail", label: "Skills not in your master CV", detail: `${newSkills.join(", ")}. Remove them, or add them through “I have this skill” with where you used them.` }
      : { status: "pass", label: "Every skill is backed by your CV", detail: "No skill appears that isn't in your master CV, your confirmed profile or one of your own additions." },
  );

  // 2. Numbers and results
  const sourceNumbers = numbersIn(source);
  const newNumbers = [...numbersIn(finalCv)].filter((n) => !sourceNumbers.has(n));
  items.push(
    newNumbers.length
      ? { status: "fail", label: "Figures not in your master CV", detail: `${newNumbers.slice(0, 8).join(", ")}. Numbers and results must come from you.` }
      : { status: "pass", label: "No new figures or results", detail: "Every number, percentage and amount also appears in your master CV or profile." },
  );

  // 3. Employers, titles and dates
  const masterLines = new Set(master.split("\n").map(norm));
  const changedRoles = finalCv
    .split("\n")
    .filter((l) => RANGE_LINE.test(l) && !masterLines.has(norm(l)))
    .map((l) => l.trim());
  items.push(
    changedRoles.length
      ? { status: "fail", label: "Job titles, employers or dates changed", detail: changedRoles.slice(0, 3).join(" | ") }
      : { status: "pass", label: "Employment history unchanged", detail: "Job titles, employers and dates are exactly as in your master CV." },
  );

  // 4. Certifications
  const sourceCerts = new Set(source.match(CERTS) ?? []);
  const newCerts = [...new Set(finalCv.match(CERTS) ?? [])].filter((c) => !sourceCerts.has(c));
  items.push(
    newCerts.length
      ? { status: "fail", label: "Qualifications not in your master CV", detail: newCerts.join(", ") }
      : { status: "pass", label: "No new qualifications", detail: "Certifications and qualifications match your master CV." },
  );

  // 5. Text the user wrote
  if (yours.length) {
    items.push({ status: "warn", label: `${yours.length} part${yours.length === 1 ? "" : "s"} written by you`, detail: "Please double-check that your own additions and edits are accurate." });
  }

  // 6. Cover letter
  if (coverLetter.trim()) {
    const placeholders = coverLetter.match(/\[[^\]]+\]/g) ?? [];
    const letterSkills = detectSkills(coverLetter).filter((s) => !sourceSkills.has(s));
    const letterNumbers = [...numbersIn(coverLetter)].filter((n) => !sourceNumbers.has(n) && !/^(19|20)\d{2}$/.test(n));
    if (placeholders.length) items.push({ status: "warn", label: `Cover letter: ${placeholders.length} [bracketed] part${placeholders.length === 1 ? "" : "s"} to complete`, detail: placeholders.slice(0, 4).join(" ") });
    if (letterSkills.length || letterNumbers.length) {
      items.push({ status: "warn", label: "Cover letter mentions things not in your CV", detail: [...letterSkills, ...letterNumbers].slice(0, 8).join(", ") + ". Keep them only if they're true." });
    }
    if (!placeholders.length && !letterSkills.length && !letterNumbers.length) items.push({ status: "pass", label: "Cover letter is complete and consistent", detail: "No unfilled parts, and nothing beyond your CV." });
  }

  return { items, problems: items.filter((i) => i.status === "fail").length, warnings: items.filter((i) => i.status === "warn").length };
}
