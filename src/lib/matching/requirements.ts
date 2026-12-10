import type { Job, Seniority } from "@/lib/jobs/types";
import { inferSeniorityFromTitle } from "@/lib/jobs/sources/normalise";
import { canonicalSkill, detectSkills, SKILLS } from "@/lib/talent/skills";
import { sentences, stem, words } from "./text";

/**
 * Step 1 of matching: read the advert and list what it asks for.
 * Everything here is quoted from or found in the advert itself.
 */

export type Importance = "required" | "mentioned" | "preferred";

export type JobRequirements = {
  skills: { name: string; importance: Importance }[];
  /** Minimum years of experience stated in the advert, if any. */
  minYears?: number;
  seniority: Seniority;
  /** The advert's most frequent meaningful words (stemmed), used for "responsibilities" evidence. */
  keyTerms: string[];
  /** Phrases that may limit who can apply (quoted from the advert). */
  eligibility: { kind: EligibilityKind; quote: string; language?: string }[];
  /** True when the advert offers visa sponsorship in so many words. */
  offersVisaSponsorship: boolean;
};

export type EligibilityKind = "nationality" | "work_authorisation" | "no_sponsorship" | "clearance" | "licence" | "language";

const REQUIRED = /\b(required|requires?|requirements?|must|essential|mandatory|minimum|at least|you have|you will have|you bring|you'll have|qualifications?|we need|need to have)\b/i;
const PREFERRED = /\b(preferred|preferably|desirable|nice[- ]to[- ]have|bonus|a plus|is a plus|advantage|advantageous|ideally|would be great|beneficial)\b/i;

const RANK: Record<Importance, number> = { required: 3, mentioned: 2, preferred: 1 };

const LANGUAGES = SKILLS.filter((s) => s.category === "language").map((s) => s.name);

const ELIGIBILITY_RULES: { kind: EligibilityKind; pattern: RegExp }[] = [
  { kind: "nationality", pattern: /\b[A-Z][a-z]+(?:\s[A-Z][a-z]+)?\s+nationals?\s+only\b|\bonly\s+(?:open\s+to\s+)?[A-Z][a-z]+\s+nationals?\b|\b(?:citizens?|citizenship)\s+(?:only|required)\b|\bmust\s+be\s+an?\s+[A-Z][a-z]+\s+(?:national|citizen)\b/ },
  { kind: "work_authorisation", pattern: /\bmust\s+(?:be|have)\s+(?:legally\s+)?(?:authori[sz]ed|eligible|the\s+right)\s+to\s+work\s+in\s+(?:the\s+)?[A-Z][\w.]*(?:\s[A-Z][\w.]*)*/ },
  { kind: "no_sponsorship", pattern: /\b(?:no|not\s+able\s+to\s+offer|unable\s+to\s+(?:offer|provide)|cannot\s+(?:offer|provide)|does\s+not\s+(?:offer|provide))\s+(?:visa\s+)?sponsorship\b|\bsponsorship\s+(?:is\s+)?not\s+(?:available|provided|offered)\b/i },
  { kind: "clearance", pattern: /\bsecurity\s+clearance\b/i },
  { kind: "licence", pattern: /\bvalid\s+(?:[A-Z]{2,4}\s+)?driv(?:ing|er'?s)\s+licen[cs]e\b/i },
];

const memo = new Map<string, JobRequirements>();

export function analyseJob(job: Job): JobRequirements {
  const cacheKey = `${job.id}:${job.description.length}:${job.skills.length}`;
  const cached = memo.get(cacheKey);
  if (cached) return cached;

  const text = `${job.title}. ${job.description}`;
  const found = new Map<string, Importance>();
  const bump = (name: string, importance: Importance) => {
    const prev = found.get(name);
    if (!prev || RANK[importance] > RANK[prev]) found.set(name, importance);
  };

  let minYears: number | undefined;
  const eligibility: JobRequirements["eligibility"] = [];
  let section: Importance = "mentioned"; // headings like "Requirements:" / "Nice to have:" apply to the lines after them

  for (const sentence of sentences(text)) {
    const isHeading = sentence.length < 60 && /:$/.test(sentence);
    const own: Importance | null = PREFERRED.test(sentence) ? "preferred" : REQUIRED.test(sentence) ? "required" : null;
    if (isHeading) {
      section = own ?? (/\b(responsibilit|what you.ll do|about|duties|role)\b/i.test(sentence) ? "mentioned" : section);
      continue;
    }
    const importance = own ?? section;
    for (const skill of detectSkills(sentence)) bump(skill, importance);

    // "5+ years of experience", "3-5 years' experience", "minimum of 7 years"
    const years = sentence.match(/\b(\d{1,2})\s*(?:\+|plus)?\s*(?:(?:-|–|to)\s*\d{1,2}\s*)?\+?\s*years?\b/i);
    if (years && /experience|background|track record|in (?:a|an|the)\b/i.test(sentence) && importance !== "preferred") {
      const n = Number(years[1]);
      if (n > 0 && n <= 30) minYears = minYears === undefined ? n : Math.min(minYears, n);
    }

    for (const rule of ELIGIBILITY_RULES) {
      const m = sentence.match(rule.pattern);
      if (m) eligibility.push({ kind: rule.kind, quote: m[0].trim() });
    }
    if (/\b(fluen\w*|proficien\w*|native|bilingual|written and spoken|spoken and written)\b/i.test(sentence) && importance !== "preferred") {
      for (const language of LANGUAGES) {
        if (language !== "English" && new RegExp(`\\b${language}\\b`).test(sentence)) {
          eligibility.push({ kind: "language", quote: sentence.length > 120 ? `${sentence.slice(0, 117)}…` : sentence, language });
        }
      }
    }
  }

  // Tags supplied by the job source count as "mentioned" unless the text says more.
  for (const tag of job.skills) {
    const name = canonicalSkill(tag);
    if (name && SKILLS.some((s) => s.name === name)) bump(name, "mentioned");
  }

  const counts = new Map<string, number>();
  for (const w of words(job.description)) {
    const s = stem(w);
    if (s.length >= 4) counts.set(s, (counts.get(s) ?? 0) + 1);
  }
  const keyTerms = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 20)
    .map(([term]) => term);

  const result: JobRequirements = {
    skills: [...found.entries()]
      .map(([name, importance]) => ({ name, importance }))
      .sort((a, b) => RANK[b.importance] - RANK[a.importance] || a.name.localeCompare(b.name)),
    minYears,
    seniority: job.seniority !== "unspecified" ? job.seniority : inferSeniorityFromTitle(job.title),
    keyTerms,
    eligibility: dedupeEligibility(eligibility),
    offersVisaSponsorship: /\b(?:visa\s+sponsorship\s+(?:is\s+)?(?:available|provided|offered)|we\s+(?:offer|provide|sponsor)\s+(?:a\s+)?visas?|will\s+sponsor)\b/i.test(job.description),
  };
  if (memo.size > 5000) memo.clear();
  memo.set(cacheKey, result);
  return result;
}

function dedupeEligibility(items: JobRequirements["eligibility"]) {
  const seen = new Set<string>();
  return items.filter((i) => {
    const key = `${i.kind}:${i.quote.toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
