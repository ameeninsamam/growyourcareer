import type { CareerLevel } from "@/lib/profile/profile";

/**
 * Suggests other job titles worth searching for, from the skills the user has
 * confirmed. A suggestion is a search idea, not a claim that the user is qualified:
 * each one says which of the user's skills it is based on.
 */

type Family = { name: string; signals: string[]; titles: [title: string, level: CareerLevel][] };

const FAMILIES: Family[] = [
  {
    name: "Audit, risk & controls",
    signals: ["Internal audit", "External audit", "Risk management", "Internal controls", "SOX compliance", "COSO framework", "IT audit", "Corporate governance"],
    titles: [
      ["Internal Auditor", "mid"],
      ["Senior Internal Auditor", "senior"],
      ["Risk & Controls Specialist", "senior"],
      ["Internal Audit Manager", "manager"],
      ["Risk Manager", "manager"],
      ["Internal Controls Manager", "manager"],
      ["GRC Manager (Governance Risk & Compliance)", "manager"],
      ["Head of Internal Audit", "director"],
      ["Chief Audit Executive", "executive"],
      ["Chief Risk Officer", "executive"],
    ],
  },
  {
    name: "Compliance",
    signals: ["Compliance", "Anti-money laundering", "Fraud investigation", "Data protection", "Due diligence", "Policy development"],
    titles: [
      ["Compliance Officer", "mid"],
      ["AML Analyst", "mid"],
      ["Senior Compliance Officer", "senior"],
      ["Compliance Manager", "manager"],
      ["AML / Financial Crime Manager", "manager"],
      ["Head of Compliance", "director"],
    ],
  },
  {
    name: "Accounting & financial reporting",
    signals: ["Financial reporting", "IFRS", "US GAAP", "General ledger", "Month-end close", "Consolidation", "Accounts payable", "Accounts receivable", "Bank reconciliation", "Bookkeeping"],
    titles: [
      ["Accountant", "entry"],
      ["General Accountant", "mid"],
      ["Senior Accountant", "senior"],
      ["Financial Reporting Specialist", "senior"],
      ["Finance Manager", "manager"],
      ["Financial Controller", "manager"],
      ["Head of Financial Reporting", "director"],
      ["Finance Director", "director"],
      ["Chief Financial Officer (CFO)", "executive"],
    ],
  },
  {
    name: "Financial planning & analysis",
    signals: ["FP&A", "Budgeting", "Forecasting", "Financial analysis", "Financial modelling", "Variance analysis", "Investment analysis"],
    titles: [
      ["Financial Analyst", "mid"],
      ["Senior Financial Analyst", "senior"],
      ["FP&A Manager", "manager"],
      ["Head of FP&A", "director"],
    ],
  },
  {
    name: "Data & analytics",
    signals: ["Data analysis", "Power BI", "Tableau", "SQL", "Statistics", "Data visualisation", "Python", "Audit analytics"],
    titles: [
      ["Data Analyst", "mid"],
      ["Business Intelligence Analyst", "mid"],
      ["Senior Data Analyst", "senior"],
      ["Analytics Manager", "manager"],
    ],
  },
  {
    name: "Software engineering",
    signals: ["JavaScript", "TypeScript", "Python", "Java", "C#", "React", "Node.js", "SQL", "AWS", "Docker", "Git"],
    titles: [
      ["Junior Software Developer", "entry"],
      ["Software Engineer", "mid"],
      ["Senior Software Engineer", "senior"],
      ["Engineering Manager", "manager"],
      ["Head of Engineering", "director"],
    ],
  },
  {
    name: "Project & change",
    signals: ["Project management", "Programme management", "PRINCE2", "Agile methods", "Change management", "Process improvement", "Lean Six Sigma", "Stakeholder management"],
    titles: [
      ["Project Coordinator", "entry"],
      ["Project Manager", "manager"],
      ["Process Improvement Manager", "manager"],
      ["Programme Manager", "director"],
      ["Head of PMO", "director"],
    ],
  },
  {
    name: "People & HR",
    signals: ["Recruitment", "Performance management", "Training and development", "Employee relations", "HR administration", "Payroll"],
    titles: [
      ["HR Officer", "mid"],
      ["Talent Acquisition Specialist", "senior"],
      ["HR Business Partner", "senior"],
      ["HR Manager", "manager"],
      ["Head of HR", "director"],
    ],
  },
  {
    name: "Operations & supply chain",
    signals: ["Supply chain management", "Procurement", "Logistics", "Inventory management", "Vendor management", "Contract management"],
    titles: [
      ["Procurement Officer", "mid"],
      ["Senior Buyer", "senior"],
      ["Procurement Manager", "manager"],
      ["Supply Chain Manager", "manager"],
      ["Head of Procurement", "director"],
    ],
  },
  {
    name: "Marketing & sales",
    signals: ["Digital marketing", "SEO", "Social media marketing", "Content writing", "Brand management", "Market research", "B2B sales", "Account management", "CRM", "Business development"],
    titles: [
      ["Marketing Executive", "mid"],
      ["Account Manager", "senior"],
      ["Marketing Manager", "manager"],
      ["Business Development Manager", "manager"],
      ["Head of Marketing", "director"],
    ],
  },
];

const ORDER: CareerLevel[] = ["entry", "mid", "senior", "manager", "director", "executive"];

export type TitleSuggestion = { title: string; basedOn: string[]; family: string };

export function suggestTitles(input: { skills: string[]; seniority: CareerLevel | null; existing: string[] }, limit = 8): TitleSuggestion[] {
  const have = new Set(input.skills.map((s) => s.toLowerCase()));
  const existing = new Set(input.existing.map((t) => t.trim().toLowerCase()));
  const level = input.seniority ? ORDER.indexOf(input.seniority) : null;
  const families = FAMILIES.map((f) => ({ f, hits: f.signals.filter((s) => have.has(s.toLowerCase())) }))
    .filter((x) => x.hits.length >= 2)
    .sort((a, b) => b.hits.length - a.hits.length);

  const out: TitleSuggestion[] = [];
  for (const { f, hits } of families) {
    // Titles at the user's level first, then one step either side.
    const ranked = f.titles
      .map(([title, lvl]) => ({ title, distance: level === null ? 0 : Math.abs(ORDER.indexOf(lvl) - level) }))
      .filter((t) => t.distance <= 1)
      .sort((a, b) => a.distance - b.distance);
    for (const t of ranked) {
      if (existing.has(t.title.toLowerCase()) || out.some((o) => o.title === t.title)) continue;
      out.push({ title: t.title, basedOn: hits.slice(0, 3), family: f.name });
    }
  }
  // Interleave families so one field doesn't crowd out the rest.
  const byFamily = new Map<string, TitleSuggestion[]>();
  for (const s of out) byFamily.set(s.family, [...(byFamily.get(s.family) ?? []), s]);
  const mixed: TitleSuggestion[] = [];
  for (let i = 0; mixed.length < out.length; i++) for (const list of byFamily.values()) if (list[i]) mixed.push(list[i]);
  return mixed.slice(0, limit);
}
