import { SKILLS, type SkillCategory } from "@/lib/talent/skills";

/** A short list of industry families, so "Banking" and "Accounting & Finance" count as the same field. */
export const INDUSTRIES = {
  finance: "Finance, accounting & banking",
  technology: "Technology & software",
  data: "Data & analytics",
  marketing: "Marketing & communications",
  sales: "Sales & business development",
  hr: "Human resources",
  operations: "Operations, logistics & supply chain",
  healthcare: "Healthcare",
  education: "Education",
  engineering: "Engineering & construction",
  energy: "Energy, oil & gas",
  government: "Government & public sector",
  hospitality: "Hospitality & travel",
  retail: "Retail & e-commerce",
  legal: "Legal & compliance",
  consulting: "Consulting & professional services",
  design: "Design & creative",
  support: "Customer support",
} as const;

export type IndustryKey = keyof typeof INDUSTRIES;

const KEYWORDS: [IndustryKey, RegExp][] = [
  ["finance", /financ|account|bank|audit|insur|fintech|invest|tax|treasur|payroll|credit|capital/i],
  ["technology", /software|tech|it\b|saas|develop|engineering.*software|programm|devops|cloud|cyber|web|internet|computer/i],
  ["data", /\bdata\b|analytics|machine learning|\bai\b|business intelligence/i],
  ["marketing", /marketing|communications|\bpr\b|advertis|brand|content|media|seo/i],
  ["sales", /sales|business development|account management/i],
  ["hr", /human resources|\bhr\b|recruit|talent|people/i],
  ["operations", /operations|logistic|supply chain|procure|warehouse|transport/i],
  ["healthcare", /health|medical|clinic|hospital|pharma|nurs|care\b/i],
  ["education", /educat|teach|school|universit|academ|training/i],
  ["engineering", /construct|civil|mechanical|electrical|manufactur|engineering/i],
  ["energy", /energy|oil|gas|petro|renewable|utilities|power/i],
  ["government", /government|public sector|ministry|municipal/i],
  ["hospitality", /hospitality|hotel|travel|tourism|restaurant|food/i],
  ["retail", /retail|e-?commerce|consumer|fmcg/i],
  ["legal", /legal|law|compliance|regulat/i],
  ["consulting", /consult|advisory|professional services|big four/i],
  ["design", /design|creative|ux|ui\b/i],
  ["support", /customer (support|service|success)|help ?desk/i],
];

/** Industry families named in a free-text industry label or job title. */
export function industriesFromText(text: string): IndustryKey[] {
  if (!text) return [];
  return KEYWORDS.filter(([, re]) => re.test(text)).map(([key]) => key);
}

const CATEGORY_TO_INDUSTRY: Partial<Record<SkillCategory, IndustryKey>> = {
  finance: "finance",
  audit_risk: "finance",
  technology: "technology",
  data: "data",
  sales_marketing: "marketing",
  operations: "operations",
  design: "design",
};

/** Guesses a candidate's fields from their confirmed skills (used only when they haven't chosen industries). */
export function industriesFromSkills(skills: string[]): IndustryKey[] {
  const counts = new Map<IndustryKey, number>();
  for (const name of skills) {
    const def = SKILLS.find((s) => s.name === name);
    const key = def && CATEGORY_TO_INDUSTRY[def.category];
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([k]) => k);
}

export function isIndustryKey(v: unknown): v is IndustryKey {
  return typeof v === "string" && v in INDUSTRIES;
}
