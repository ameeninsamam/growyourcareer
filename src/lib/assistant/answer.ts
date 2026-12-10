import type { Job } from "@/lib/jobs/types";
import { formatPlace } from "@/lib/jobs/labels";
import { analyseJob } from "@/lib/matching/requirements";
import { BAND_LABELS, type MatchResult } from "@/lib/matching/score";
import { words } from "@/lib/matching/text";
import type { Profile } from "@/lib/profile/profile";
import { buildInsights } from "@/lib/insights/insights";
import { annualSalary } from "@/lib/jobs/filters";

/**
 * THE CAREER ASSISTANT (rule-based for now).
 * Recognises common questions and answers from the user's own data: their profile, CV,
 * matches and tracker. Every answer lists the evidence it used. It never makes things up:
 * if it can't answer, it says so.
 */

export type Scored = { job: Job; match: MatchResult };
export type Evidence = { label: string; href: string };
export type Answer = { title: string; paragraphs: string[]; bullets: string[]; evidence: Evidence[]; note?: string };

export type AssistantContext = {
  items: Scored[];
  profile: Profile;
  cvText: string;
  /** Jobs the user is tracking, with their stage (sent from the browser). */
  tracked: { jobId: string; stage: string }[];
};

const jobLink = (j: Job): Evidence => ({ label: `${j.title} · ${j.company}`, href: `/jobs/${encodeURIComponent(j.id)}` });
const fmt = (n: number) => new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 }).format(n);

/** Find the job(s) a question refers to by title/company words. */
export function findJobs(question: string, items: Scored[], limit = 2): Scored[] {
  const q = new Set(words(question));
  if (q.size === 0) return [];
  const scored = items
    .map((i) => {
      const t = words(`${i.job.title} ${i.job.company}`);
      const hits = t.filter((w) => q.has(w)).length;
      return { i, hits, ratio: hits / Math.max(1, t.length) };
    })
    .filter((x) => x.hits >= 2 || (x.hits === 1 && x.ratio >= 0.5))
    .sort((a, b) => b.hits - a.hits || b.ratio - a.ratio || b.i.match.score - a.i.match.score);
  return scored.slice(0, limit).map((x) => x.i);
}

function prioritise(ctx: AssistantContext): Answer {
  const trackedIds = new Set(ctx.tracked.map((t) => t.jobId));
  const top = [...ctx.items]
    .filter((i) => !trackedIds.has(i.job.id) && i.match.band !== "unsuitable")
    .sort((a, b) => b.match.score - a.match.score)
    .slice(0, 5);
  if (!top.length) return { title: "No jobs to prioritise yet", paragraphs: ["I couldn't find suitable new vacancies. Add target roles and skills to your profile, or broaden your preferred countries."], bullets: [], evidence: [{ label: "Profile & Preferences", href: "/profile" }] };
  return {
    title: "Five jobs to prioritise today",
    paragraphs: ["Ranked by estimated match, leaving out jobs you're already tracking. A score estimates fit; it doesn't predict hiring."],
    bullets: top.map(({ job, match }) => `${match.score}% · ${job.title} at ${job.company} (${formatPlace(job.location)}). ${match.reasons[0] ?? match.recommendation}${match.missingRequired.length ? ` Gap: ${match.missingRequired.slice(0, 2).join(", ")}.` : ""}`),
    evidence: top.map(({ job }) => jobLink(job)),
  };
}

function explain(s: Scored): Answer {
  const { job, match } = s;
  return {
    title: `Why ${job.title} at ${job.company} scores ${match.score}%`,
    paragraphs: [`${BAND_LABELS[match.band]}. ${match.recommendation}`],
    bullets: [
      ...match.components.map((c) => `${c.label}: ${Number.isInteger(c.score) ? c.score : c.score.toFixed(1)} / ${c.max}. ${c.note}`),
      ...match.gaps.map((g) => `Gap: ${g}`),
      ...match.concerns.map((c) => `Check: ${c}`),
    ],
    evidence: [jobLink(job), { label: "Your profile", href: "/profile" }],
  };
}

function missingSkills(ctx: AssistantContext): Answer {
  const ins = buildInsights(ctx.items, ctx.profile.skills, ctx.cvText);
  if (!ins.missing.length) return { title: "No recurring skill gaps", paragraphs: [`Across the ${ins.basis} vacancies that fit you best, no skill was missing repeatedly.`], bullets: [], evidence: [{ label: "Top Matches", href: "/matches" }] };
  return {
    title: "Skills you're most often missing",
    paragraphs: [`Across the ${ins.basis} vacancies that fit you best, these skills were asked for but aren't in your CV or profile. If you have any of them, add evidence to your CV. If not, they're good learning goals.`],
    bullets: ins.missing.map((m) => `${m.name}: in ${m.count} vacanc${m.count === 1 ? "y" : "ies"}${m.required ? `, required in ${m.required}` : ""}`),
    evidence: [{ label: "Top Matches", href: "/matches" }, { label: "Resume Studio", href: "/resume" }],
  };
}

function countries(ctx: AssistantContext): Answer {
  const ins = buildInsights(ctx.items, ctx.profile.skills, ctx.cvText);
  if (!ins.countries.length) return { title: "Where the opportunities are", paragraphs: ["Most vacancies that fit you are remote roles with no fixed country, so I can't rank countries yet. More country-specific sources will help."], bullets: [], evidence: [{ label: "Job Sources", href: "/sources" }] };
  return {
    title: "Countries with the most matching vacancies",
    paragraphs: [`Based only on the vacancies currently in our listings (${ins.basis} that fit you best). This shows where our sources have jobs, not the whole job market.`],
    bullets: ins.countries.map((c) => `${c.name}: ${c.count} matching vacanc${c.count === 1 ? "y" : "ies"}, best match ${c.best}%`),
    evidence: ins.countries.map((c) => ({ label: `Jobs in ${c.name}`, href: `/jobs?country=${c.code}` })),
  };
}

function salary(ctx: AssistantContext, target?: Scored): Answer {
  const ins = buildInsights(ctx.items, ctx.profile.skills, ctx.cvText);
  const bullets: string[] = [];
  const evidence: Evidence[] = [];
  if (target?.job.salary) {
    bullets.push(`${target.job.title} at ${target.job.company} advertises ${target.job.salary.currency} ${fmt(annualSalary(target.job))} a year (${target.job.salary.isPublishedByEmployer ? "published by the employer" : "an estimate"}).`);
    evidence.push(jobLink(target.job));
  }
  for (const s of ins.salaries) bullets.push(`Similar vacancies (${s.count}): median ${s.currency} ${fmt(s.median)} a year, range ${fmt(s.low)} to ${fmt(s.high)}.`);
  const exp = ctx.profile.salaryExpectation && ctx.profile.salaryCurrency ? `Your stated expectation is ${ctx.profile.salaryCurrency} ${fmt(ctx.profile.salaryExpectation)} per ${ctx.profile.salaryPeriod}.` : "You haven't set a salary expectation in your profile yet.";
  return {
    title: "Salary guidance",
    paragraphs: [
      bullets.length ? "These figures come only from salaries published in adverts we hold: a small sample, not verified market data." : "There aren't enough published salaries among your matches to give a reliable figure (I need at least 3 in one currency).",
      exp,
      "When negotiating: anchor on the role's responsibilities and your evidenced results, ask for the full package (allowances, housing, bonus, leave), and get the final offer in writing. Check official salary surveys for your country before you decide.",
    ],
    bullets,
    evidence: [...evidence, { label: "Profile & Preferences", href: "/profile" }],
    note: "Estimates, not guarantees.",
  };
}

function interview(ctx: AssistantContext, target?: Scored): Answer {
  const job = target?.job;
  if (!job) {
    return { title: "Which interview?", paragraphs: ["Tell me the job title or company, for example \"Prepare me for the interview at Example Bank\". Or move the job to the Interview stage in My Applications and ask again."], bullets: [], evidence: [{ label: "My Applications", href: "/applications" }] };
  }
  const req = analyseJob(job);
  const cvLines = ctx.cvText.split("\n").map((l) => l.replace(/^\s*[-•*]\s*/, "").trim()).filter((l) => l.length > 25);
  const skillQs = req.skills.slice(0, 4).map((s) => {
    const evidence = cvLines.find((l) => l.toLowerCase().includes(s.name.toLowerCase().split(" ")[0]));
    return `"Tell me about a time you used ${s.name} to solve a real problem."${evidence ? ` Build your STAR answer from your CV: "${evidence.slice(0, 140)}${evidence.length > 140 ? "…" : ""}"` : " I couldn't find this in your CV. If you have the experience, prepare a true example. If not, say honestly how you'd learn it."}`;
  });
  return {
    title: `Interview preparation: ${job.title} at ${job.company}`,
    paragraphs: [
      "Likely questions, based on the advert and your CV. Answer with STAR (Situation, Task, Action, Result), using only things you really did, with numbers where you have them.",
      "Questions you could ask them: What would success look like in the first six months? What are the biggest challenges for the team right now? How is performance measured? What are the next steps in the process?",
    ],
    bullets: [
      "\"Walk me through your CV and why this role interests you.\"",
      ...skillQs,
      "\"Describe a time you disagreed with a stakeholder. What did you do?\"",
      "\"Tell me about a mistake you made and what you learned.\"",
      ...(req.minYears ? [`They ask for ${req.minYears}+ years: prepare a clear summary of how your experience adds up.`] : []),
    ],
    evidence: [jobLink(job), { label: "My Applications (add interview notes)", href: "/applications" }],
    note: "Mock interviews with feedback and voice practice will come with the AI upgrade.",
  };
}

function compare(ctx: AssistantContext, found: Scored[]): Answer {
  if (found.length < 2) return { title: "Which two jobs?", paragraphs: ["Name both jobs or companies, for example \"Compare the Example Bank and Example Group roles\"."], bullets: [], evidence: [{ label: "Top Matches", href: "/matches" }] };
  const [a, b] = found;
  return {
    title: `${a.job.company} vs ${b.job.company}`,
    paragraphs: ["Side by side, using the same transparent scoring. Salary is compared only when both adverts publish one."],
    bullets: [
      `Overall: ${a.match.score}% vs ${b.match.score}%`,
      ...a.match.components.map((c, i) => `${c.label}: ${c.score} vs ${b.match.components[i].score} (out of ${c.max})`),
      a.job.salary && b.job.salary && a.job.salary.currency === b.job.salary.currency ? `Salary: ${a.job.salary.currency} ${fmt(annualSalary(a.job))} vs ${fmt(annualSalary(b.job))} a year` : "Salary: can't compare (not published by both, or different currencies)",
      `Location: ${formatPlace(a.job.location)} vs ${formatPlace(b.job.location)}`,
    ],
    evidence: [jobLink(a.job), jobLink(b.job)],
    note: "For job offers, also compare benefits, growth, team and stability. Those aren't in the adverts.",
  };
}

const HELP: Answer = {
  title: "Here's what I can help with",
  paragraphs: ["I'm a rule-based assistant for now: I answer from your profile, CV, matches and tracker, and show the evidence. Try one of these:"],
  bullets: ["Which five jobs should I prioritise today?", "Why is the Senior Internal Auditor job a match?", "What skills am I missing?", "Which countries have the best opportunities for me?", "What salary should I ask for?", "Prepare me for an interview at Example Bank", "Compare the Example Bank and Example Group jobs", "Improve my CV for a vacancy"],
  evidence: [],
};

export function answer(question: string, ctx: AssistantContext): Answer {
  const q = question.toLowerCase();
  const found = findJobs(question, ctx.items);
  const interviewTarget = found[0] ?? ctx.items.find((i) => ctx.tracked.some((t) => t.jobId === i.job.id && t.stage === "interview"));
  if (/\bcompare\b|\bvs\b|versus/.test(q)) return compare(ctx, found);
  if (/interview|prepare me/.test(q)) return interview(ctx, interviewTarget);
  if (/salary|pay\b|negotiat|compensation|package/.test(q)) return salary(ctx, found[0]);
  if (/\bwhy\b|explain|match\b.*%|score/.test(q) && found[0]) return explain(found[0]);
  if (/missing|gap|lack|learn|certif|improve my skills/.test(q)) return missingSkills(ctx);
  if (/countr|where\b|location|region/.test(q)) return countries(ctx);
  if (/prioriti|which jobs|best jobs|top jobs|apply (for|to) (first|today)|should i apply/.test(q)) return prioritise(ctx);
  if (/improve|tailor|cv|resume|résumé/.test(q)) {
    const t = found[0];
    return {
      title: t ? `Improve your CV for ${t.job.title}` : "Improve your CV",
      paragraphs: [
        t
          ? `Open the Resume Studio for this job. It suggests changes with reasons (summary, skill order, bullet order, wording) and you approve each one. It currently scores ${t.match.score}%.`
          : "Open the Resume Studio and choose a vacancy. You'll see each suggested change with its reason and approve or reject it. Nothing is invented.",
      ],
      bullets: buildInsights(ctx.items, ctx.profile.skills, ctx.cvText).tips.map((x) => x.text),
      evidence: [{ label: "Resume Studio", href: t ? `/resume?job=${encodeURIComponent(t.job.id)}` : "/resume" }],
    };
  }
  if (found[0]) return explain(found[0]);
  return HELP;
}
