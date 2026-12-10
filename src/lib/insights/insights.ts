import type { Job } from "@/lib/jobs/types";
import { annualSalary } from "@/lib/jobs/filters";
import { countryName } from "@/lib/jobs/labels";
import { analyseJob } from "@/lib/matching/requirements";
import type { MatchResult } from "@/lib/matching/score";

/**
 * Career insights worked out from the jobs we hold and the user's matches.
 * Every number says how many vacancies it is based on; nothing is invented.
 */

export type Scored = { job: Job; match: MatchResult };

export type SkillCount = { name: string; count: number; youHave: boolean };
export type SalaryBenchmark = { currency: string; median: number; low: number; high: number; count: number };
export type CvTip = { kind: "confirm" | "evidence" | "profile"; text: string };

export type Insights = {
  basis: number; // how many relevant vacancies the insights use
  inDemand: SkillCount[];
  missing: { name: string; count: number; required: number }[];
  countries: { code: string; name: string; count: number; best: number }[];
  salaries: SalaryBenchmark[];
  tips: CvTip[];
};

const RELEVANT = new Set(["strong", "potential"]);

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function buildInsights(items: Scored[], confirmedSkills: string[], cvText: string): Insights {
  // Use strong + potential matches; if there are too few, fall back to the top 20 by score.
  let pool = items.filter((i) => RELEVANT.has(i.match.band));
  if (pool.length < 5) pool = [...items].sort((a, b) => b.match.score - a.match.score).slice(0, 20);

  const confirmed = new Set(confirmedSkills.map((s) => s.toLowerCase()));
  const demand = new Map<string, number>();
  for (const { job } of pool) for (const s of analyseJob(job).skills) demand.set(s.name, (demand.get(s.name) ?? 0) + 1);
  const haveAnywhere = new Set<string>();
  for (const { match } of pool) for (const m of match.matchedSkills) haveAnywhere.add(m.name);

  const inDemand = [...demand.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map(([name, count]) => ({ name, count, youHave: haveAnywhere.has(name) || confirmed.has(name.toLowerCase()) }));

  const miss = new Map<string, { count: number; required: number }>();
  for (const { match } of pool) {
    for (const n of match.missingRequired) {
      const e = miss.get(n) ?? { count: 0, required: 0 };
      e.count++;
      e.required++;
      miss.set(n, e);
    }
    for (const n of [...match.missingOther, ...match.missingPreferred]) {
      const e = miss.get(n) ?? { count: 0, required: 0 };
      e.count++;
      miss.set(n, e);
    }
  }
  const missing = [...miss.entries()]
    .sort((a, b) => b[1].required - a[1].required || b[1].count - a[1].count)
    .slice(0, 6)
    .map(([name, v]) => ({ name, ...v }));

  const byCountry = new Map<string, { count: number; best: number }>();
  for (const { job, match } of pool) {
    const code = job.location.countryCode;
    if (!code) continue;
    const e = byCountry.get(code) ?? { count: 0, best: 0 };
    e.count++;
    e.best = Math.max(e.best, match.score);
    byCountry.set(code, e);
  }
  const countries = [...byCountry.entries()]
    .sort((a, b) => b[1].count - a[1].count || b[1].best - a[1].best)
    .slice(0, 5)
    .map(([code, v]) => ({ code, name: countryName(code), ...v }));

  // Salary benchmarks: only salaries the employer published, grouped by currency, at least 3 per currency.
  const byCurrency = new Map<string, number[]>();
  for (const { job } of pool) {
    if (!job.salary?.isPublishedByEmployer) continue;
    const a = annualSalary(job);
    if (a <= 0) continue;
    const list = byCurrency.get(job.salary.currency) ?? [];
    list.push(a);
    byCurrency.set(job.salary.currency, list);
  }
  const salaries = [...byCurrency.entries()]
    .filter(([, xs]) => xs.length >= 3)
    .map(([currency, xs]) => ({ currency, median: median(xs), low: Math.min(...xs), high: Math.max(...xs), count: xs.length }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);

  // CV tips: only things we can point to. We never suggest claiming a skill.
  const tips: CvTip[] = [];
  const cvLower = cvText.toLowerCase();
  for (const s of inDemand) {
    if (tips.length >= 4) break;
    if (s.youHave && !confirmed.has(s.name.toLowerCase()) && cvLower.includes(s.name.toLowerCase())) {
      tips.push({ kind: "confirm", text: `${s.name} appears in your CV and in ${s.count} relevant vacanc${s.count === 1 ? "y" : "ies"}. Confirm it in your profile so it counts fully.` });
    }
  }
  for (const m of missing.slice(0, 3)) {
    tips.push({
      kind: "evidence",
      text: `${m.name} is asked for in ${m.count} relevant vacanc${m.count === 1 ? "y" : "ies"} but isn't in your CV. If you genuinely have it, add a line showing where you used it. If not, it's a learning goal.`,
    });
  }
  return { basis: pool.length, inDemand, missing, countries, salaries, tips };
}
