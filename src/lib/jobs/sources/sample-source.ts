import type { Job } from "../types";
import type { JobSource } from "./types";

/**
 * SAMPLE DATA — NOT REAL VACANCIES.
 *
 * All companies below are fictional. This source exists so we can build and
 * test the dashboard before connecting real, licensed job sources in Phase 2.
 * The UI shows a clear "sample data" notice while this source is active.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** Dates are relative to "now" so the sample data never looks stale. */
function daysFromNow(days: number, now: Date): string {
  return new Date(now.getTime() + days * DAY_MS).toISOString();
}

type SampleJob = Omit<Job, "id" | "sourceId" | "sourceName" | "postedAt" | "expiresAt"> & {
  postedDaysAgo: number;
  /** Days until expiry; negative = already expired; undefined = unknown. */
  expiresInDays?: number;
};

const SAMPLE_JOBS: SampleJob[] = [
  {
    sourceJobId: "s-001",
    title: "Senior Internal Auditor",
    company: "Gulf Horizon Holdings (DEMO)",
    location: { countryCode: "AE", city: "Dubai" },
    remoteType: "hybrid",
    employmentType: "full_time",
    seniority: "senior",
    industry: "Finance & Accounting",
    description:
      "Plan and deliver risk-based internal audits across finance, procurement and operations. Evaluate internal controls, prepare audit reports for the Audit Committee and track remediation of findings. Requires 5+ years of internal or external audit experience and a recognised accounting or audit qualification.",
    skills: ["Internal Audit", "Risk Assessment", "Internal Controls", "IFRS", "Audit Reporting", "Data Analytics"],
    salary: { min: 25000, max: 32000, currency: "AED", period: "month", isPublishedByEmployer: true },
    applyUrl: "https://example.com/jobs/s-001",
    postedDaysAgo: 2,
    expiresInDays: 28,
  },
  {
    sourceJobId: "s-002",
    title: "Finance Manager",
    company: "Pearl Coast Trading (DEMO)",
    location: { countryCode: "QA", city: "Doha" },
    remoteType: "onsite",
    employmentType: "full_time",
    seniority: "manager",
    industry: "Finance & Accounting",
    description:
      "Lead month-end and year-end close, budgeting and forecasting for a growing trading group. Manage a team of four accountants, own management reporting and liaise with external auditors and banks.",
    skills: ["Financial Reporting", "Budgeting", "Forecasting", "IFRS", "Team Leadership", "ERP Systems"],
    salary: { min: 28000, max: 35000, currency: "QAR", period: "month", isPublishedByEmployer: true },
    applyUrl: "https://example.com/jobs/s-002",
    postedDaysAgo: 1,
    expiresInDays: 30,
  },
  {
    sourceJobId: "s-003",
    title: "Risk & Compliance Analyst",
    company: "Northgate Digital Bank (DEMO)",
    location: { countryCode: "GB", city: "London" },
    remoteType: "hybrid",
    employmentType: "full_time",
    seniority: "mid",
    industry: "Banking & Financial Services",
    description:
      "Support the second line of defence with regulatory compliance monitoring, control testing and risk reporting. Experience with AML/KYC frameworks and regulatory reporting is an advantage.",
    skills: ["Compliance Monitoring", "AML", "KYC", "Risk Reporting", "Control Testing"],
    salary: { min: 48000, max: 58000, currency: "GBP", period: "year", isPublishedByEmployer: true },
    applyUrl: "https://example.com/jobs/s-003",
    postedDaysAgo: 4,
    expiresInDays: 20,
  },
  {
    sourceJobId: "s-004",
    title: "Data Analyst",
    company: "Brightline Analytics (DEMO)",
    location: { countryCode: "US" },
    remoteType: "remote",
    employmentType: "full_time",
    seniority: "mid",
    industry: "Technology",
    description:
      "Build dashboards and analyses that help product and operations teams make decisions. Strong SQL is essential; experience with Python and a BI tool such as Power BI or Tableau is expected.",
    skills: ["SQL", "Python", "Power BI", "Tableau", "Statistics", "Stakeholder Management"],
    salary: { min: 85000, max: 105000, currency: "USD", period: "year", isPublishedByEmployer: true },
    applyUrl: "https://example.com/jobs/s-004",
    postedDaysAgo: 3,
    expiresInDays: 25,
  },
  {
    sourceJobId: "s-005",
    title: "Head of Internal Audit",
    company: "Al Noor Infrastructure Group (DEMO)",
    location: { countryCode: "SA", city: "Riyadh" },
    remoteType: "onsite",
    employmentType: "full_time",
    seniority: "director",
    industry: "Construction & Infrastructure",
    description:
      "Establish and lead the internal audit function, reporting functionally to the Audit Committee. Develop the audit charter, annual plan and methodology aligned with IIA standards. 12+ years of audit experience, including leadership roles, required.",
    skills: ["Internal Audit", "Audit Strategy", "Corporate Governance", "Team Leadership", "Risk Management"],
    applyUrl: "https://example.com/jobs/s-005",
    postedDaysAgo: 6,
    expiresInDays: 24,
  },
  {
    sourceJobId: "s-006",
    title: "Frontend Developer (React)",
    company: "Cedar Labs (DEMO)",
    location: { countryCode: "DE", city: "Berlin" },
    remoteType: "hybrid",
    employmentType: "full_time",
    seniority: "mid",
    industry: "Technology",
    description:
      "Build accessible, fast user interfaces in React and TypeScript for a B2B SaaS product. You will work closely with design and backend engineers.",
    skills: ["React", "TypeScript", "CSS", "Accessibility", "Testing"],
    salary: { min: 60000, max: 75000, currency: "EUR", period: "year", isPublishedByEmployer: true },
    applyUrl: "https://example.com/jobs/s-006",
    postedDaysAgo: 5,
    expiresInDays: 21,
  },
  {
    sourceJobId: "s-007",
    title: "HR Business Partner",
    company: "Oasis Hospitality Group (DEMO)",
    location: { countryCode: "AE", city: "Abu Dhabi" },
    remoteType: "onsite",
    employmentType: "full_time",
    seniority: "senior",
    industry: "Hospitality",
    description:
      "Partner with operational leaders on workforce planning, employee relations, performance management and talent development across five hotel properties.",
    skills: ["Employee Relations", "Workforce Planning", "Performance Management", "UAE Labour Law", "Talent Development"],
    salary: { min: 22000, max: 27000, currency: "AED", period: "month", isPublishedByEmployer: true },
    applyUrl: "https://example.com/jobs/s-007",
    postedDaysAgo: 8,
    expiresInDays: 14,
  },
  {
    sourceJobId: "s-008",
    title: "Junior Accountant",
    company: "Lotus Business Services (DEMO)",
    location: { countryCode: "IN", city: "Bengaluru" },
    remoteType: "onsite",
    employmentType: "full_time",
    seniority: "entry",
    industry: "Finance & Accounting",
    description:
      "Process payables and receivables, prepare bank reconciliations and support month-end close. Suitable for recent commerce graduates.",
    skills: ["Bookkeeping", "Reconciliations", "Accounts Payable", "Excel", "Tally"],
    salary: { min: 400000, max: 550000, currency: "INR", period: "year", isPublishedByEmployer: true },
    applyUrl: "https://example.com/jobs/s-008",
    postedDaysAgo: 1,
    expiresInDays: 30,
  },
  {
    sourceJobId: "s-009",
    title: "IT Audit Manager",
    company: "Straits Assurance Partners (DEMO)",
    location: { countryCode: "SG", city: "Singapore" },
    remoteType: "hybrid",
    employmentType: "full_time",
    seniority: "manager",
    industry: "Professional Services",
    description:
      "Lead IT general controls and application controls reviews for financial-services clients. Experience with cloud environments and frameworks such as COBIT or ISO 27001 is valued. CISA preferred.",
    skills: ["IT Audit", "ITGC", "COBIT", "ISO 27001", "Cloud Security", "Client Management"],
    salary: { min: 9000, max: 12000, currency: "SGD", period: "month", isPublishedByEmployer: true },
    applyUrl: "https://example.com/jobs/s-009",
    postedDaysAgo: 9,
    expiresInDays: 12,
  },
  {
    sourceJobId: "s-010",
    title: "Customer Success Manager",
    company: "Tidewater Software (DEMO)",
    location: { countryCode: "GB", city: "Manchester" },
    remoteType: "remote",
    employmentType: "full_time",
    seniority: "mid",
    industry: "Technology",
    description:
      "Own a portfolio of mid-market customers, drive adoption and renewals, and be the voice of the customer inside the product team.",
    skills: ["Account Management", "Customer Onboarding", "CRM", "Renewals", "Communication"],
    salary: { min: 40000, max: 50000, currency: "GBP", period: "year", isPublishedByEmployer: true },
    applyUrl: "https://example.com/jobs/s-010",
    postedDaysAgo: 12,
    expiresInDays: 9,
  },
  {
    sourceJobId: "s-011",
    title: "Procurement Specialist",
    company: "Desert Rose Energy (DEMO)",
    location: { countryCode: "QA", city: "Doha" },
    remoteType: "onsite",
    employmentType: "contract",
    seniority: "mid",
    industry: "Energy",
    description:
      "12-month contract supporting strategic sourcing, supplier evaluation and contract administration for a major capital project.",
    skills: ["Strategic Sourcing", "Supplier Evaluation", "Contract Management", "Negotiation", "SAP"],
    applyUrl: "https://example.com/jobs/s-011",
    postedDaysAgo: 3,
    expiresInDays: 27,
  },
  {
    sourceJobId: "s-012",
    title: "Chief Financial Officer",
    company: "Meridian Health Network (DEMO)",
    location: { countryCode: "AE", city: "Dubai" },
    remoteType: "onsite",
    employmentType: "full_time",
    seniority: "executive",
    industry: "Healthcare",
    description:
      "Lead finance, treasury, investor relations and strategic planning for a multi-site healthcare group preparing for expansion across the GCC.",
    skills: ["Financial Strategy", "Treasury", "Investor Relations", "M&A", "Board Reporting"],
    applyUrl: "https://example.com/jobs/s-012",
    postedDaysAgo: 15,
    expiresInDays: 15,
  },
  {
    sourceJobId: "s-013",
    title: "Marketing Coordinator (Part-time)",
    company: "Maple & Co Studio (DEMO)",
    location: { countryCode: "CA", city: "Toronto" },
    remoteType: "hybrid",
    employmentType: "part_time",
    seniority: "entry",
    industry: "Marketing & Media",
    description:
      "Coordinate social media calendars, campaign assets and event logistics, 20 hours per week.",
    skills: ["Social Media", "Content Scheduling", "Canva", "Event Coordination"],
    salary: { min: 22, max: 26, currency: "CAD", period: "hour", isPublishedByEmployer: true },
    applyUrl: "https://example.com/jobs/s-013",
    postedDaysAgo: 2,
    expiresInDays: 18,
  },
  {
    sourceJobId: "s-014",
    title: "Graduate Audit Associate",
    company: "Harbour Point Accountants (DEMO)",
    location: { countryCode: "AU", city: "Sydney" },
    remoteType: "onsite",
    employmentType: "full_time",
    seniority: "entry",
    industry: "Professional Services",
    description:
      "Join our external audit graduate programme with study support towards a professional accounting qualification.",
    skills: ["External Audit", "Excel", "Accounting Standards", "Attention to Detail"],
    salary: { min: 68000, max: 72000, currency: "AUD", period: "year", isPublishedByEmployer: true },
    applyUrl: "https://example.com/jobs/s-014",
    postedDaysAgo: 20,
    expiresInDays: 5,
  },
  {
    sourceJobId: "s-015",
    title: "Supply Chain Analyst",
    company: "Falcon Logistics (DEMO)",
    location: { countryCode: "AE", city: "Dubai" },
    remoteType: "hybrid",
    employmentType: "full_time",
    seniority: "mid",
    industry: "Logistics",
    description:
      "Analyse inventory, demand and transport data to improve service levels and reduce costs across a regional distribution network.",
    skills: ["Supply Chain Analytics", "Excel", "SQL", "Demand Planning", "Power BI"],
    applyUrl: "https://example.com/jobs/s-015",
    postedDaysAgo: 7,
    // expiry unknown
  },
  {
    sourceJobId: "s-016",
    title: "Senior Financial Analyst",
    company: "Pearl Coast Trading (DEMO)",
    location: { countryCode: "QA", city: "Doha" },
    remoteType: "hybrid",
    employmentType: "full_time",
    seniority: "senior",
    industry: "Finance & Accounting",
    description:
      "This vacancy has closed. It is included in the sample data to demonstrate that expired listings are hidden from the dashboard.",
    skills: ["Financial Modelling", "FP&A", "Excel"],
    applyUrl: "https://example.com/jobs/s-016",
    postedDaysAgo: 45,
    expiresInDays: -3, // already expired
  },
];

export const sampleSource: JobSource = {
  id: "sample",
  name: "DEMO data",
  licence: {
    kind: "sample",
    notes: "Fictional vacancies created for development and testing only.",
  },
  // Used automatically when no live source returns jobs, or always with SHOW_SAMPLE_JOBS=true.
  isEnabled: () => process.env.SHOW_SAMPLE_JOBS === "true",
  async fetchJobs(): Promise<Job[]> {
    return demoJobs(new Date());
  },
};

/** The fictional DEMO vacancies, with dates relative to `now`. */
export function demoJobs(now: Date): Job[] {
    return SAMPLE_JOBS.map(({ postedDaysAgo, expiresInDays, ...job }) => ({
      ...job,
      id: `sample:${job.sourceJobId}`,
      sourceId: "sample",
      sourceName: "DEMO data",
      postedAt: daysFromNow(-postedDaysAgo, now),
      expiresAt: expiresInDays === undefined ? undefined : daysFromNow(expiresInDays, now),
    }));
}
