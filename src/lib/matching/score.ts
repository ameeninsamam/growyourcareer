import type { Job, Seniority } from "@/lib/jobs/types";
import { countryName } from "@/lib/jobs/labels";
import { detectSkills } from "@/lib/talent/skills";
import { industriesFromSkills, industriesFromText, INDUSTRIES, type IndustryKey } from "./industries";
import { analyseJob, type JobRequirements } from "./requirements";
import { stem, stems, titleStems, words } from "./text";

/**
 * THE MATCHING ENGINE.
 *
 * A transparent 100-point estimate of how well a vacancy fits a candidate:
 *   Relevant experience 25 · Skills 20 · Responsibilities 20 · Industry 15 · Seniority 10 · Preferences 10
 *
 * Principles:
 *  - Evidence only: a skill counts only if it is in the user's confirmed profile or appears in their CV.
 *  - No inflation: when the advert doesn't say something, that part gets at most a partial score, never full marks.
 *  - Required skills are weighted three times as much as preferred ones, and a missing required skill
 *    stops a job from being labelled a "strong match".
 *  - It is an estimate of fit, not a prediction of being hired.
 */

export type Candidate = {
  skills: string[]; // confirmed by the user
  cvText: string;
  headline: string;
  summary: string;
  targetTitles: string[];
  yearsExperience: number | null;
  seniority?: Seniority;
  industries: IndustryKey[];
  countryCode?: string;
  preferredCountries: string[];
  remotePreference: "any" | "remote" | "hybrid" | "onsite";
  salaryExpectation?: { amount: number; currency: string; period: "year" | "month" };
};

export type MatchBand = "strong" | "potential" | "gap" | "unsuitable";

export const BAND_LABELS: Record<MatchBand, string> = {
  strong: "Strong match",
  potential: "Potential match",
  gap: "Skills gap",
  unsuitable: "Not currently suitable",
};

export type ComponentKey = "experience" | "skills" | "responsibilities" | "industry" | "seniority" | "preferences";

export type MatchComponent = { key: ComponentKey; label: string; score: number; max: number; note: string };

export type MatchResult = {
  score: number;
  band: MatchBand;
  recommendation: string;
  components: MatchComponent[];
  matchedSkills: { name: string; importance: string; evidence: "profile" | "cv" }[];
  missingRequired: string[];
  missingOther: string[];
  missingPreferred: string[];
  matchedTerms: string[];
  missingTerms: string[];
  reasons: string[];
  gaps: string[];
  concerns: string[];
  /** "low" when the profile is too thin to judge fairly. */
  confidence: "normal" | "low";
};

const LEVEL: Record<Exclude<Seniority, "unspecified">, number> = { entry: 0, mid: 1, senior: 2, manager: 3, director: 4, executive: 5 };
const LEVEL_NAME = ["entry level", "mid level", "senior", "manager", "director", "executive"];
const round1 = (n: number) => Math.round(n * 10) / 10;

export function candidateLevel(c: Candidate): number | null {
  if (c.seniority && c.seniority !== "unspecified") return LEVEL[c.seniority];
  const titles = [...c.targetTitles, c.headline].join(" ").toLowerCase();
  if (/\b(chief|cfo|ceo|coo|cto|vice president|vp)\b/.test(titles)) return 5;
  if (/\b(director|head of)\b/.test(titles)) return 4;
  if (/\bmanager\b/.test(titles)) return 3;
  if (/\b(senior|lead|principal)\b/.test(titles)) return 2;
  if (c.yearsExperience === null) return null;
  return c.yearsExperience < 2 ? 0 : c.yearsExperience < 5 ? 1 : c.yearsExperience < 10 ? 2 : 3;
}

function annual(amount: number, period: "year" | "month" | "hour") {
  return period === "year" ? amount : period === "month" ? amount * 12 : amount * 2080;
}

export function scoreJob(job: Job, c: Candidate): MatchResult {
  const req: JobRequirements = analyseJob(job);
  const reasons: string[] = [];
  const gaps: string[] = [];
  const concerns: string[] = [];
  const evidenceText = [c.cvText, c.summary, c.headline, c.targetTitles.join(". ")].join("\n");
  const cvSkills = new Set(detectSkills(c.cvText));
  const profileSkills = new Set(c.skills);
  const thinProfile = c.cvText.length < 300 && c.skills.length < 3;

  // ---------------------------------------------------------- experience (25)
  const jobTitle = titleStems(job.title);
  const candidateTitles = [...c.targetTitles, c.headline].filter(Boolean);
  let bestTitle = 0;
  let bestTitleName = "";
  for (const t of candidateTitles) {
    const ts = new Set(titleStems(t));
    const overlap = jobTitle.filter((w) => ts.has(w)).length / Math.max(1, jobTitle.length);
    if (overlap > bestTitle) [bestTitle, bestTitleName] = [overlap, t];
  }
  const cvStems = stems(c.cvText);
  const cvTitleOverlap = jobTitle.filter((w) => cvStems.has(w)).length / Math.max(1, jobTitle.length);
  const titleScore = 15 * Math.max(bestTitle, cvTitleOverlap * 0.8);

  let yearsScore: number;
  let yearsNote: string;
  if (c.yearsExperience === null) {
    yearsScore = 0;
    yearsNote = "your years of experience aren't in your profile";
    gaps.push("Add your years of experience to your profile so experience can be compared.");
  } else if (req.minYears === undefined) {
    yearsScore = 7;
    yearsNote = "the advert doesn't state years required";
  } else if (c.yearsExperience >= req.minYears) {
    yearsScore = 10;
    yearsNote = `${c.yearsExperience} years vs ${req.minYears}+ asked`;
    reasons.push(`You have ${c.yearsExperience} years of experience; the advert asks for at least ${req.minYears}.`);
  } else {
    yearsScore = 10 * (c.yearsExperience / req.minYears);
    yearsNote = `${c.yearsExperience} years vs ${req.minYears}+ asked`;
    gaps.push(`The advert asks for ${req.minYears}+ years of experience; your profile says ${c.yearsExperience}.`);
  }
  if (bestTitle >= 0.6) reasons.push(`Your target role “${bestTitleName}” is closely related to “${job.title}”.`);
  else if (cvTitleOverlap >= 0.6) reasons.push(`Your CV mentions work related to “${job.title}”.`);
  else if (jobTitle.length > 0) gaps.push(`“${job.title}” is not close to the job titles in your profile or CV.`);
  const experience = round1(titleScore + yearsScore);

  // -------------------------------------------------------------- skills (20)
  const weight = { required: 3, mentioned: 1.5, preferred: 1 } as const;
  const matchedSkills: MatchResult["matchedSkills"] = [];
  const missingRequired: string[] = [];
  const missingOther: string[] = [];
  const missingPreferred: string[] = [];
  let have = 0;
  let total = 0;
  for (const { name, importance } of req.skills) {
    total += weight[importance];
    const evidence = profileSkills.has(name) ? "profile" : cvSkills.has(name) ? "cv" : null;
    if (evidence) {
      have += weight[importance];
      matchedSkills.push({ name, importance, evidence });
    } else if (importance === "required") missingRequired.push(name);
    else if (importance === "preferred") missingPreferred.push(name);
    else missingOther.push(name);
  }
  let skills: number;
  let skillsNote: string;
  if (req.skills.length === 0) {
    skills = 10;
    skillsNote = "the advert names no skills we recognise";
  } else {
    skills = round1((20 * have) / total);
    skillsNote = `${matchedSkills.length} of ${req.skills.length} skills found in your profile or CV`;
    if (matchedSkills.length > 0) {
      reasons.push(`You have ${matchedSkills.length} of the ${req.skills.length} skills the advert mentions: ${matchedSkills.slice(0, 6).map((s) => s.name).join(", ")}.`);
    }
  }
  if (missingRequired.length) gaps.push(`Required in the advert but not found in your profile or CV: ${missingRequired.join(", ")}.`);
  if (missingOther.length) gaps.push(`Also mentioned, not found in your profile or CV: ${missingOther.slice(0, 6).join(", ")}.`);
  if (missingPreferred.length) gaps.push(`Preferred (not essential): ${missingPreferred.join(", ")}.`);

  // ---------------------------------------------------- responsibilities (20)
  const evidenceStems = new Set(words(evidenceText).map(stem));
  const matchedTerms = req.keyTerms.filter((t) => evidenceStems.has(t));
  const missingTerms = req.keyTerms.filter((t) => !evidenceStems.has(t));
  const responsibilities = req.keyTerms.length ? round1((20 * Math.min(1, matchedTerms.length / Math.min(req.keyTerms.length, 15)))) : 10;
  const respNote = req.keyTerms.length
    ? `${matchedTerms.length} of the advert's ${req.keyTerms.length} key terms appear in your CV or profile`
    : "the advert is too short to compare";
  if (req.keyTerms.length && matchedTerms.length / req.keyTerms.length >= 0.5) reasons.push("Your CV describes work similar to this role's main responsibilities.");

  // ------------------------------------------------------------ industry (15)
  const jobIndustries = industriesFromText(`${job.industry} ${job.title}`);
  const mine = c.industries.length ? c.industries : industriesFromSkills([...profileSkills, ...cvSkills]);
  let industry: number;
  let industryNote: string;
  if (jobIndustries.length === 0) {
    industry = 7.5;
    industryNote = "the advert's industry isn't clear";
  } else if (mine.length === 0) {
    industry = 5;
    industryNote = "add your industries to your profile";
  } else if (jobIndustries.some((i) => mine.includes(i))) {
    const shared = jobIndustries.find((i) => mine.includes(i))!;
    industry = 15;
    industryNote = INDUSTRIES[shared];
    reasons.push(`Same field as your background: ${INDUSTRIES[shared]}.`);
  } else {
    industry = 4;
    industryNote = `${INDUSTRIES[jobIndustries[0]]}, different from your background`;
    gaps.push(`Different industry (${INDUSTRIES[jobIndustries[0]]}); transferable skills may still apply.`);
  }

  // ----------------------------------------------------------- seniority (10)
  const jobLevel = req.seniority === "unspecified" ? null : LEVEL[req.seniority];
  const myLevel = candidateLevel(c);
  let seniority: number;
  let seniorityNote: string;
  if (jobLevel === null) {
    seniority = 7;
    seniorityNote = "the advert doesn't state a level";
  } else if (myLevel === null) {
    seniority = 4;
    seniorityNote = `advert is ${LEVEL_NAME[jobLevel]}; add your level or years`;
  } else {
    const diff = jobLevel - myLevel;
    seniority = Math.abs(diff) === 0 ? 10 : Math.abs(diff) === 1 ? 6 : Math.abs(diff) === 2 ? 2 : 0;
    seniorityNote = `${LEVEL_NAME[jobLevel]} role; your level: ${LEVEL_NAME[myLevel]}`;
    if (diff === 0) reasons.push(`The role's level (${LEVEL_NAME[jobLevel]}) matches yours.`);
    else if (diff > 0) gaps.push(`This is a step up (${LEVEL_NAME[jobLevel]}) from your current level (${LEVEL_NAME[myLevel]}).`);
    else gaps.push(`This role (${LEVEL_NAME[jobLevel]}) is below your level (${LEVEL_NAME[myLevel]}).`);
  }

  // --------------------------------------------------------- preferences (10)
  let location: number;
  const where = job.location.countryCode;
  const region = job.location.region?.trim() ?? "";
  const worldwide = !region || /anywhere|worldwide|global|remote/i.test(region);
  if (job.remoteType === "remote") {
    if (c.remotePreference === "onsite") location = 2;
    else if (!worldwide && !where && c.countryCode && !region.toLowerCase().includes(countryName(c.countryCode).toLowerCase())) {
      location = 1;
      concerns.push(`Remote, but the advert limits it to: ${region}.`);
    } else location = 4;
  } else if (!where) location = 2;
  else if (c.preferredCountries.length === 0) location = c.countryCode === where ? 4 : 3;
  else if (c.preferredCountries.includes(where)) location = 4;
  else {
    location = 0;
    gaps.push(`${countryName(where)} is not one of your preferred countries.`);
  }

  let arrangement: number;
  if (c.remotePreference === "any" || c.remotePreference === job.remoteType) arrangement = 3;
  else if (job.remoteType === "unspecified") arrangement = 2;
  else if (c.remotePreference === "hybrid" && job.remoteType === "remote") arrangement = 2;
  else arrangement = 0;

  let salary: number;
  let salaryNote = "";
  if (!c.salaryExpectation) salary = 1.5;
  else if (!job.salary || (!job.salary.max && !job.salary.min)) {
    salary = 1.5;
    salaryNote = "salary not published";
  } else if (job.salary.currency !== c.salaryExpectation.currency) {
    salary = 1.5;
    salaryNote = `salary in ${job.salary.currency}, not compared with your ${c.salaryExpectation.currency} expectation`;
  } else {
    const top = annual(job.salary.max ?? job.salary.min!, job.salary.period);
    const want = annual(c.salaryExpectation.amount, c.salaryExpectation.period);
    salary = top >= want ? 3 : 0;
    if (top < want) gaps.push(`The published salary is below your expectation.`);
  }
  const preferences = round1(location + arrangement + salary);
  const prefNote = [
    location >= 3 ? "location fits" : location === 0 ? "location doesn't fit" : "location partly fits",
    arrangement === 3 ? "arrangement fits" : arrangement === 0 ? `${job.remoteType} doesn't suit your preference` : "arrangement unclear",
    salaryNote,
  ].filter(Boolean).join(" · ");
  if (location >= 4 && arrangement === 3) reasons.push("Location and work arrangement fit your preferences.");

  // -------------------------------------------------------------- eligibility
  for (const e of req.eligibility) {
    if (e.kind === "language" && e.language && (profileSkills.has(e.language) || cvSkills.has(e.language))) continue;
    if (e.kind === "no_sponsorship" && where && c.countryCode === where) continue;
    const prefix: Record<string, string> = {
      nationality: "Possible nationality restriction",
      work_authorisation: "Work authorisation required",
      no_sponsorship: "No visa sponsorship",
      clearance: "Security clearance required",
      licence: "Driving licence required",
      language: "Language requirement",
    };
    concerns.push(`${prefix[e.kind]}: the advert says “${e.quote}”. Check that you are eligible before applying.`);
  }

  // ------------------------------------------------------------------- total
  const components: MatchComponent[] = [
    { key: "experience", label: "Relevant experience", score: experience, max: 25, note: yearsNote },
    { key: "skills", label: "Skills & competencies", score: skills, max: 20, note: skillsNote },
    { key: "responsibilities", label: "Responsibilities", score: responsibilities, max: 20, note: respNote },
    { key: "industry", label: "Industry", score: industry, max: 15, note: industryNote },
    { key: "seniority", label: "Seniority", score: seniority, max: 10, note: seniorityNote },
    { key: "preferences", label: "Location, salary & preferences", score: preferences, max: 10, note: prefNote },
  ];
  const score = Math.max(0, Math.min(100, Math.round(components.reduce((s, x) => s + x.score, 0))));
  let band: MatchBand = score >= 80 ? "strong" : score >= 65 ? "potential" : score >= 50 ? "gap" : "unsuitable";
  // A missing required skill or an eligibility concern means it can't be called a strong match.
  if (band === "strong" && (missingRequired.length > 0 || concerns.length > 0)) band = "potential";

  const recommendation = {
    strong: "Strong opportunity. Worth prioritising: review the advert and tailor your CV.",
    potential: missingRequired.length
      ? "Worth considering if you can show the missing required skills; otherwise expect a stretch."
      : "Reasonable fit. Check the gaps below before deciding.",
    gap: "Several gaps. Apply only if you can address them, or treat it as a development target.",
    unsuitable: "Not a good fit for your current profile.",
  }[band];

  return {
    score,
    band,
    recommendation,
    components,
    matchedSkills,
    missingRequired,
    missingOther,
    missingPreferred,
    matchedTerms,
    missingTerms,
    reasons,
    gaps,
    concerns,
    confidence: thinProfile ? "low" : "normal",
  };
}
