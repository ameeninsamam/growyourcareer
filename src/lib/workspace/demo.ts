import type { Candidate } from "@/lib/matching/score";
import { EMPTY_PROFILE, type Profile } from "@/lib/profile/profile";
import { DEFAULT_ALERTS, type Application, type JobSnapshot, type Stage, type UserState } from "./types";

/**
 * DEMO WORKSPACE — FICTIONAL.
 * Shown to visitors who are not signed in, so they can try every feature.
 * Nothing here is a real person, CV, employer or application.
 */

export const DEMO_CV_TEXT = `DEMO CANDIDATE (fictional)
Internal Audit Manager · Doha, Qatar

PROFESSIONAL SUMMARY
Internal audit and risk professional with 8 years of experience in banking and industrial groups across the GCC.
Leads risk-based audit plans, evaluates internal controls under the COSO framework and reports findings to audit committees.

EXPERIENCE
Internal Audit Manager, Example Industrial Group (DEMO), Doha · 2021–present
- Lead a team of 4 auditors delivering a risk-based internal audit plan across finance, procurement and operations.
- Evaluate internal controls, track remediation of audit findings and report quarterly to the audit committee.
- Introduced data analytics (Excel, Power BI) to test full populations of payments and journal entries.

Senior Internal Auditor, Example Bank (DEMO), Doha · 2017–2021
- Planned and executed audits of credit, treasury and compliance functions, including anti-money laundering (AML) controls.
- Reviewed IFRS financial reporting and month-end close controls.
- Supported SOX-style controls testing and risk management workshops with stakeholders.

EDUCATION
BSc Accounting (DEMO University)

CERTIFICATIONS
Certified Internal Auditor (CIA)

SKILLS
Internal audit, risk management, internal controls, COSO, IFRS, AML, financial reporting, Microsoft Excel, Power BI,
stakeholder management, team leadership, report writing, Arabic, English`;

export const DEMO_PROFILE: Profile = {
  ...EMPTY_PROFILE,
  fullName: "Demo Candidate",
  headline: "Internal Audit Manager | Risk & Controls | GCC banking and industry",
  locationCountry: "QA",
  locationCity: "Doha",
  yearsExperience: 8,
  summary:
    "Internal audit and risk professional with 8 years of experience in banking and industrial groups across the GCC.",
  skills: [
    "Internal audit",
    "Risk management",
    "Internal controls",
    "COSO framework",
    "IFRS",
    "Anti-money laundering",
    "Financial reporting",
    "Microsoft Excel",
    "Power BI",
    "Stakeholder management",
    "Team leadership",
    "Report writing",
    "Arabic",
    "English",
  ],
  targetTitles: ["Internal Audit Manager", "Senior Internal Auditor", "Head of Internal Audit", "Risk Manager"],
  preferredCountries: ["QA", "AE", "SA"],
  remotePreference: "any",
  education: ["BSc Accounting (DEMO University)"],
  certifications: ["Certified Internal Auditor (CIA)"],
  industries: ["finance"],
  seniority: "manager",
  salaryExpectation: 30000,
  salaryCurrency: "QAR",
  salaryPeriod: "month",
};

export function candidateFromProfile(p: Profile, cvText: string): Candidate {
  return {
    skills: p.skills,
    cvText,
    headline: p.headline,
    summary: p.summary,
    targetTitles: p.targetTitles,
    yearsExperience: p.yearsExperience,
    seniority: p.seniority ?? undefined,
    industries: p.industries,
    countryCode: p.locationCountry || undefined,
    preferredCountries: p.preferredCountries,
    remotePreference: p.remotePreference,
    salaryExpectation:
      p.salaryExpectation && p.salaryCurrency
        ? { amount: p.salaryExpectation, currency: p.salaryCurrency, period: p.salaryPeriod }
        : undefined,
  };
}

const DAY = 86_400_000;
const iso = (now: Date, daysAgo: number) => new Date(now.getTime() - daysAgo * DAY).toISOString();
const day = (now: Date, offset: number) => new Date(now.getTime() + offset * DAY).toISOString().slice(0, 10);

/** The demo pipeline: a few fictional applications at different stages. */
export function demoUserState(snapshots: Map<string, JobSnapshot>, now: Date): UserState {
  const seed: { jobId: string; stage: Stage; path: Stage[]; extra?: Partial<Application> }[] = [
    {
      jobId: "sample:s-001",
      stage: "interview",
      path: ["interested", "cv_tailored", "applied", "interview"],
      extra: {
        appliedOn: day(now, -9),
        contactName: "Recruiter (DEMO)",
        followUpOn: day(now, 2),
        notes: "First interview booked with the Head of Audit. Prepare examples on data analytics and audit committee reporting.",
      },
    },
    { jobId: "sample:s-009", stage: "applied", path: ["interested", "cv_tailored", "applied"], extra: { appliedOn: day(now, -4), followUpOn: day(now, 3) } },
    { jobId: "sample:s-005", stage: "shortlisted", path: ["interested", "shortlisted"] },
    { jobId: "sample:s-002", stage: "cv_tailored", path: ["interested", "cv_tailored"] },
    { jobId: "sample:s-003", stage: "rejected", path: ["interested", "applied", "rejected"], extra: { appliedOn: day(now, -20), notes: "Polite rejection: role went to an internal candidate." } },
    { jobId: "sample:s-011", stage: "interested", path: ["interested"] },
  ];
  const applications: Application[] = [];
  seed.forEach((s, i) => {
    const job = snapshots.get(s.jobId);
    if (!job) return;
    const history = s.path.map((stage, k) => ({ stage, at: iso(now, 14 - i - (s.path.length - k) * 2) }));
    applications.push({
      id: `demo-app-${i + 1}`,
      jobId: s.jobId,
      job,
      stage: s.stage,
      appliedOn: null,
      contactName: "",
      contactEmail: "",
      followUpOn: null,
      notes: "",
      coverLetter: "",
      resumeVersionId: null,
      history,
      createdAt: history[0].at,
      updatedAt: history[history.length - 1].at,
      isDemo: true,
      ...s.extra,
    });
  });
  return { marks: { "sample:s-012": "saved", "sample:s-006": "hidden" }, applications, resumeVersions: [], alerts: DEFAULT_ALERTS };
}
