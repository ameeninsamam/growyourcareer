import type { Job } from "@/lib/jobs/types";
import { analyseJob } from "@/lib/matching/requirements";
import type { MatchResult } from "@/lib/matching/score";
import { stem, stems, words } from "@/lib/matching/text";
import type { Profile } from "@/lib/profile/profile";
import { detectSkills } from "@/lib/talent/skills";
import type { ResumeChange } from "@/lib/workspace/types";
import { bulletText, isBullet, splitSections } from "./structure";

/**
 * RULE-BASED CV TAILORING (no AI yet).
 *
 * It only ever:
 *   - rewrites a summary from facts already in the profile/CV,
 *   - reorders things that are already in the CV (skills, bullets),
 *   - tightens wording without changing meaning ("Responsible for managing X" -> "Managed X").
 * It never adds a skill, qualification, employer, date or result. Missing requirements are
 * listed for the user to confirm in their own words.
 */

export type KeywordStatus = { name: string; importance: "required" | "mentioned" | "preferred"; inCv: boolean };

export type TailorResult = { changes: ResumeChange[]; keywords: KeywordStatus[] };

// Gerund -> past tense, for verbs common in CVs. Unknown verbs are left alone.
const PAST: Record<string, string> = {
  managing: "Managed", leading: "Led", preparing: "Prepared", developing: "Developed", overseeing: "Oversaw",
  coordinating: "Coordinated", planning: "Planned", reviewing: "Reviewed", implementing: "Implemented",
  delivering: "Delivered", supervising: "Supervised", monitoring: "Monitored", conducting: "Conducted",
  performing: "Performed", maintaining: "Maintained", designing: "Designed", building: "Built", creating: "Created",
  analysing: "Analysed", analyzing: "Analyzed", reporting: "Reported", handling: "Handled", producing: "Produced",
  establishing: "Established", running: "Ran", executing: "Executed", evaluating: "Evaluated", testing: "Tested",
  training: "Trained", recruiting: "Recruited", negotiating: "Negotiated", drafting: "Drafted", ensuring: "Ensured",
  organising: "Organised", organizing: "Organized", processing: "Processed", reconciling: "Reconciled", auditing: "Audited",
};

const WORDING = /^(?:i was |was )?(?:responsible for|in charge of|duties included|tasked with)\s+(\w+ing)\b\s*/i;

/** "Internal audit" -> "internal audit", but "IFRS" and "Power BI" keep their capitals. */
function lowerFirst(name: string): string {
  return /^[A-Z][a-z]/.test(name) && !/^(Microsoft|Power|Excel|Python|Java|Oracle|SAP|Arabic|English|French)\b/.test(name) ? name.charAt(0).toLowerCase() + name.slice(1) : name;
}

let counter = 0;
const nextId = (kind: string) => `${kind}-${Date.now().toString(36)}-${(counter++).toString(36)}`;

const RANK = { required: 0, mentioned: 1, preferred: 2 } as const;

export function tailorCv(cvText: string, profile: Profile, job: Job, match: MatchResult): TailorResult {
  const req = analyseJob(job);
  const cvSkills = new Set(detectSkills(cvText));
  const keywords: KeywordStatus[] = req.skills.map((s) => ({ name: s.name, importance: s.importance, inCv: cvSkills.has(s.name) }));
  const jobSkillRank = new Map(req.skills.map((s) => [s.name, RANK[s.importance]]));
  const jobTerms = new Set(req.keyTerms);
  const { sections } = splitSections(cvText);
  const changes: ResumeChange[] = [];

  // 1. Summary built only from facts the user has given us.
  const evidenced = match.matchedSkills
    .filter((m) => m.evidence === "cv" || cvSkills.has(m.name))
    .sort((a, b) => (RANK[a.importance as keyof typeof RANK] ?? 3) - (RANK[b.importance as keyof typeof RANK] ?? 3))
    .map((m) => lowerFirst(m.name))
    .slice(0, 3);
  const role = profile.headline.split(/[|·,–-]/)[0]?.trim();
  const summarySection = sections.find((s) => s.key === "summary");
  const originalSummary = summarySection ? summarySection.lines.join("\n").trim() : "";
  if (role && evidenced.length >= 2) {
    const list = evidenced.length === 3 ? `${evidenced[0]}, ${evidenced[1]} and ${evidenced[2]}` : `${evidenced[0]} and ${evidenced[1]}`;
    // Don't repeat years of experience if the user's own summary already states them.
    const statesYears = /\b\d+\+?\s+years\b/i.test(originalSummary);
    const opening =
      profile.yearsExperience && !statesYears
        ? `${role} with ${profile.yearsExperience} years of experience in ${list}.`
        : `${role} skilled in ${list}.`;
    // Keep the user's own sentences that speak to this job; drop none of their facts silently.
    const kept = originalSummary
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s && [...stems(s)].some((t) => jobTerms.has(t)));
    const proposed = [opening, ...kept.filter((s) => s !== opening)].join(" ").replace(/\s+/g, " ").trim();
    if (proposed && proposed !== originalSummary.replace(/\s+/g, " ")) {
      changes.push({
        id: nextId("summary"),
        kind: "summary",
        section: "Professional summary",
        original: originalSummary,
        proposed,
        reason: originalSummary
          ? "Opens with your role, years of experience and the skills this vacancy asks for, using only facts already in your CV and profile. Sentences unrelated to this job are left out of the summary (they stay elsewhere in your CV if they're there)."
          : "Your CV has no summary. This one uses only facts already in your CV and profile.",
        requirement: `Skills requested: ${evidenced.join(", ")}`,
        status: "pending",
      });
    }
  }

  // 2. Skills section: same skills, most relevant first.
  const skillsSection = sections.find((s) => s.key === "skills");
  if (skillsSection) {
    const original = skillsSection.lines.join("\n").trim();
    const items = original.split(/\s*[,;\n•·|]\s*/).map((s) => s.replace(/^[-*]\s*/, "").trim()).filter(Boolean);
    const score = (item: string) => {
      const found = detectSkills(item);
      const ranks = found.map((f) => jobSkillRank.get(f)).filter((r): r is 0 | 1 | 2 => r !== undefined);
      return ranks.length ? Math.min(...ranks) : 9;
    };
    const reordered = items.map((item, i) => ({ item, i, s: score(item) })).sort((a, b) => a.s - b.s || a.i - b.i).map((x) => x.item);
    if (items.length > 2 && reordered.some((x, i) => x !== items[i])) {
      const moved = reordered.filter((x) => score(x) < 9);
      changes.push({
        id: nextId("skills"),
        kind: "skills",
        section: skillsSection.heading,
        original,
        proposed: reordered.join(", "),
        reason: "Same skills, reordered so the ones this vacancy asks for come first. Nothing added or removed.",
        requirement: `Mentioned in the vacancy: ${moved.slice(0, 5).join(", ")}`,
        status: "pending",
      });
    }
  }

  // 3. Experience: tighten wording, and put the most relevant bullet first in each role.
  const exp = sections.find((s) => s.key === "experience");
  if (exp) {
    // Group bullets by role (a non-bullet line starts a new role).
    const groups: string[][] = [];
    let cur: string[] | null = null;
    for (const line of exp.lines) {
      if (isBullet(line)) {
        if (!cur) groups.push((cur = []));
        cur.push(line);
      } else if (line.trim()) cur = null;
    }
    for (const group of groups) {
      for (const line of group) {
        const text = bulletText(line);
        const m = WORDING.exec(text);
        const verb = m && PAST[m[1].toLowerCase()];
        if (m && verb) {
          const rest = text.slice(m[0].length);
          changes.push({
            id: nextId("wording"),
            kind: "wording",
            section: "Experience",
            original: text,
            proposed: `${verb} ${rest}`.trim(),
            reason: "Starts with an action verb instead of \"responsible for\". The meaning is unchanged, so please check it is still accurate.",
            requirement: "Clear achievement-style bullets are easier for recruiters and ATS to read",
            status: "pending",
          });
        }
      }
      if (group.length > 1) {
        const relevance = (line: string) => [...stems(bulletText(line))].filter((t) => jobTerms.has(t)).length;
        const best = group.reduce((bi, line, i) => (relevance(line) > relevance(group[bi]) ? i : bi), 0);
        if (best > 0 && relevance(group[best]) >= 2) {
          const reordered = [group[best], ...group.filter((_, i) => i !== best)];
          const terms = [...new Set(words(bulletText(group[best])).filter((w) => w.length > 3 && jobTerms.has(stem(w))))].slice(0, 4);
          changes.push({
            id: nextId("reorder"),
            kind: "reorder",
            section: "Experience",
            original: group.join("\n"),
            proposed: reordered.join("\n"),
            reason: "Moves your most relevant achievement for this vacancy to the top of the role, where recruiters look first. The wording is unchanged.",
            requirement: `Vacancy focuses on: ${terms.join(", ")}`,
            status: "pending",
          });
        }
      }
    }
  }

  return { changes, keywords: keywords.sort((a, b) => RANK[a.importance] - RANK[b.importance]) };
}

/** A user-verified addition for a missing skill: the words are the user's own. */
export function userAddition(skill: string, evidence: string, importance: string): ResumeChange {
  return {
    id: nextId("addition"),
    kind: "addition",
    section: "Skills",
    original: "",
    proposed: evidence.trim() ? `${skill}: ${evidence.trim()}` : skill,
    reason: "Added by you after confirming you have this skill.",
    requirement: `${skill} (${importance} in the vacancy)`,
    status: "approved",
    edited: true,
  };
}

/**
 * The final CV text: the original with ONLY approved changes applied.
 * Rejected and pending suggestions never appear.
 */
export function composeCv(baseText: string, changes: ResumeChange[]): string {
  let text = baseText.replace(/\r\n?/g, "\n");
  const approved = changes.filter((c) => c.status === "approved");
  for (const c of approved) {
    if (c.kind === "addition") continue;
    if (c.original && text.includes(c.original)) {
      text = text.replace(c.original, c.proposed);
    } else if (c.kind === "summary" && !c.original) {
      const lines = text.split("\n");
      const firstBreak = lines.findIndex((l, i) => i > 0 && !l.trim());
      const at = firstBreak > 0 ? firstBreak : Math.min(2, lines.length);
      lines.splice(at, 0, "", "PROFESSIONAL SUMMARY", c.proposed);
      text = lines.join("\n");
    } else if (c.kind === "wording") {
      // Bullet text may be preceded by a bullet symbol; replace inside the line.
      text = text.replace(c.original, c.proposed);
    }
  }
  const additions = approved.filter((c) => c.kind === "addition").map((c) => c.proposed);
  if (additions.length) {
    const { sections } = splitSections(text);
    const skills = sections.find((s) => s.key === "skills");
    const lines = text.split("\n");
    if (skills) {
      let insertAt = skills.end;
      while (insertAt > skills.start + 1 && !lines[insertAt - 1].trim()) insertAt--;
      lines.splice(insertAt, 0, ...additions.map((a) => `- ${a}`));
    } else {
      lines.push("", "SKILLS", ...additions.map((a) => `- ${a}`));
    }
    text = lines.join("\n");
  }
  return text.replace(/\n{3,}/g, "\n\n").trim();
}
