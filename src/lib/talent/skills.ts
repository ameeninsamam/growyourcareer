/**
 * Starter skills dictionary: the seed of the "talent intelligence database".
 *
 * Each skill has one canonical name plus the other ways people write it, so
 * "MS Excel", "Excel" and "Microsoft Excel" all count as the same skill. Later
 * phases use the same list to compare CVs with job adverts, which is how a match
 * can work even when job titles differ.
 *
 * Some names are also ordinary words ("Go", "Excel", "Lean"). Those only count
 * when written with the same capital letters: `caseSensitive` does that for a
 * whole skill, `exact` for single extra spellings. Short all-capital acronyms
 * ("SOX", "AML", "ML") are always matched exactly, so "sox" or "5 ml" never count.
 */
export type SkillCategory =
  | "finance"
  | "audit_risk"
  | "business"
  | "people"
  | "technology"
  | "data"
  | "design"
  | "sales_marketing"
  | "operations"
  | "language";

export type SkillDefinition = {
  name: string;
  category: SkillCategory;
  aliases?: string[];
  /** Extra spellings that only count with exactly this capitalisation. */
  exact?: string[];
  caseSensitive?: boolean;
};

export const SKILLS: SkillDefinition[] = [
  // Finance & accounting
  { name: "Financial reporting", category: "finance", aliases: ["financial statements", "financial statement preparation"] },
  { name: "IFRS", category: "finance", aliases: ["international financial reporting standards"] },
  { name: "US GAAP", category: "finance", aliases: ["GAAP"] },
  { name: "Budgeting", category: "finance", aliases: ["budget preparation", "budget planning"] },
  { name: "Forecasting", category: "finance", aliases: ["financial forecasting"] },
  { name: "Financial analysis", category: "finance", aliases: ["financial analyst"] },
  { name: "Financial modelling", category: "finance", aliases: ["financial modeling"] },
  { name: "FP&A", category: "finance", aliases: ["financial planning and analysis", "financial planning & analysis"] },
  { name: "Accounts payable", category: "finance", aliases: ["AP processing"] },
  { name: "Accounts receivable", category: "finance", aliases: ["AR management"] },
  { name: "General ledger", category: "finance", aliases: ["GL accounting"] },
  { name: "Bank reconciliation", category: "finance", aliases: ["reconciliations", "account reconciliation"] },
  { name: "Month-end close", category: "finance", aliases: ["month end close", "month-end closing", "period-end close", "year-end closing"] },
  { name: "Cost accounting", category: "finance", aliases: ["costing"] },
  { name: "Treasury", category: "finance", aliases: ["cash management", "treasury management"] },
  { name: "Taxation", category: "finance", aliases: ["tax compliance", "corporate tax"] },
  { name: "VAT", category: "finance", aliases: ["value added tax"], caseSensitive: true },
  { name: "Payroll", category: "finance" },
  { name: "Consolidation", category: "finance", aliases: ["group consolidation", "financial consolidation"] },
  { name: "Variance analysis", category: "finance" },
  { name: "Cash flow management", category: "finance", aliases: ["cash flow forecasting"] },
  { name: "Fixed assets", category: "finance", aliases: ["fixed asset register", "fixed asset accounting"] },
  { name: "Credit control", category: "finance", aliases: ["debt collection"] },
  { name: "Investment analysis", category: "finance", aliases: ["valuation"] },
  { name: "Islamic finance", category: "finance", aliases: ["sharia compliance", "shariah compliance"] },
  { name: "Bookkeeping", category: "finance" },

  // Audit, risk & compliance
  { name: "Internal audit", category: "audit_risk", aliases: ["internal auditing", "internal auditor"] },
  { name: "External audit", category: "audit_risk", aliases: ["statutory audit", "external auditing"] },
  { name: "Risk management", category: "audit_risk", aliases: ["enterprise risk management", "ERM"] },
  { name: "Internal controls", category: "audit_risk", aliases: ["internal control", "control testing", "controls testing"] },
  { name: "SOX compliance", category: "audit_risk", aliases: ["SOX", "Sarbanes-Oxley"] },
  { name: "Compliance", category: "audit_risk", aliases: ["regulatory compliance"] },
  { name: "Anti-money laundering", category: "audit_risk", aliases: ["AML", "AML/CFT", "KYC", "know your customer"] },
  { name: "Fraud investigation", category: "audit_risk", aliases: ["forensic audit", "forensic accounting", "fraud detection"] },
  { name: "Corporate governance", category: "audit_risk", aliases: ["governance"] },
  { name: "COSO framework", category: "audit_risk", aliases: ["COSO"] },
  { name: "IT audit", category: "audit_risk", aliases: ["information systems audit", "IS audit"] },
  { name: "ISO 27001", category: "audit_risk", aliases: ["ISO27001"] },
  { name: "Data protection", category: "audit_risk", aliases: ["GDPR", "data privacy"] },
  { name: "Due diligence", category: "audit_risk" },

  // Business & management
  { name: "Project management", category: "business", aliases: ["project manager", "managing projects"] },
  { name: "Programme management", category: "business", aliases: ["program management", "PMO"] },
  { name: "Agile methods", category: "business", aliases: ["agile methodology", "Scrum", "Kanban"], exact: ["Agile"] },
  { name: "PRINCE2", category: "business" },
  { name: "Strategic planning", category: "business", aliases: ["strategy development", "business strategy"] },
  { name: "Business analysis", category: "business", aliases: ["business analyst", "requirements gathering"] },
  { name: "Process improvement", category: "business", aliases: ["process optimisation", "process optimization", "business process improvement"] },
  { name: "Lean Six Sigma", category: "business", aliases: ["six sigma", "lean management", "lean manufacturing"] },
  { name: "Change management", category: "business" },
  { name: "Stakeholder management", category: "business", aliases: ["stakeholder engagement"] },
  { name: "Vendor management", category: "business", aliases: ["supplier management"] },
  { name: "Contract management", category: "business", aliases: ["contract negotiation"] },
  { name: "Negotiation", category: "business" },
  { name: "Business development", category: "business" },
  { name: "Policy development", category: "business", aliases: ["policies and procedures", "SOP development"] },
  { name: "Report writing", category: "business", aliases: ["reporting to management", "management reporting"] },
  { name: "Presentation skills", category: "business", aliases: ["presentations", "public speaking"] },

  // People & leadership
  { name: "Team leadership", category: "people", aliases: ["team management", "leading teams", "people management", "line management"] },
  { name: "Recruitment", category: "people", aliases: ["talent acquisition", "recruiting"] },
  { name: "Performance management", category: "people" },
  { name: "Training and development", category: "people", aliases: ["learning and development", "L&D", "staff training"] },
  { name: "Employee relations", category: "people" },
  { name: "HR administration", category: "people", aliases: ["human resources", "HR operations"] },
  { name: "Coaching", category: "people", aliases: ["mentoring"] },
  { name: "Customer service", category: "people", aliases: ["customer support", "client service"] },

  // Technology
  { name: "JavaScript", category: "technology", aliases: ["JS", "ECMAScript"] },
  { name: "TypeScript", category: "technology" },
  { name: "Python", category: "technology" },
  { name: "Java", category: "technology", caseSensitive: true },
  { name: "C#", category: "technology", aliases: ["C Sharp", ".NET", "dotnet"] },
  { name: "C++", category: "technology" },
  { name: "Go", category: "technology", aliases: ["Golang"], caseSensitive: true },
  { name: "Rust", category: "technology", caseSensitive: true },
  { name: "PHP", category: "technology" },
  { name: "Ruby", category: "technology", aliases: ["Ruby on Rails", "Rails"], caseSensitive: true },
  { name: "Swift", category: "technology", caseSensitive: true },
  { name: "Kotlin", category: "technology" },
  { name: "React", category: "technology", aliases: ["React.js", "ReactJS"], caseSensitive: true },
  { name: "Next.js", category: "technology", aliases: ["NextJS"] },
  { name: "Angular", category: "technology", caseSensitive: true },
  { name: "Vue.js", category: "technology", aliases: ["VueJS"], exact: ["Vue"] },
  { name: "Node.js", category: "technology", aliases: ["NodeJS"] },
  { name: "HTML", category: "technology", aliases: ["HTML5"] },
  { name: "CSS", category: "technology", aliases: ["CSS3", "Tailwind", "Sass"] },
  { name: "SQL", category: "technology", aliases: ["PostgreSQL", "MySQL", "SQL Server", "T-SQL", "PL/SQL"] },
  { name: "NoSQL", category: "technology", aliases: ["MongoDB", "DynamoDB", "Cassandra"] },
  { name: "AWS", category: "technology", aliases: ["Amazon Web Services"] },
  { name: "Microsoft Azure", category: "technology", aliases: ["Azure"] },
  { name: "Google Cloud", category: "technology", aliases: ["GCP", "Google Cloud Platform"] },
  { name: "Docker", category: "technology" },
  { name: "Kubernetes", category: "technology", aliases: ["K8s"] },
  { name: "CI/CD", category: "technology", aliases: ["continuous integration", "continuous delivery", "GitHub Actions", "Jenkins"] },
  { name: "Git", category: "technology", aliases: ["GitHub", "GitLab"], caseSensitive: true },
  { name: "Linux", category: "technology" },
  { name: "REST APIs", category: "technology", aliases: ["REST API", "RESTful", "API development"] },
  { name: "GraphQL", category: "technology" },
  { name: "Microservices", category: "technology" },
  { name: "Cybersecurity", category: "technology", aliases: ["cyber security", "information security", "infosec"] },
  { name: "Network administration", category: "technology", aliases: ["networking", "network engineering"] },
  { name: "IT support", category: "technology", aliases: ["helpdesk", "help desk", "technical support"] },
  { name: "Software testing", category: "technology", aliases: ["QA testing", "quality assurance testing", "test automation"] },
  { name: "Mobile development", category: "technology", aliases: ["iOS development", "Android development", "React Native", "Flutter"] },
  { name: "SAP", category: "technology", aliases: ["SAP FICO", "SAP S/4HANA", "S/4HANA"], caseSensitive: true },
  { name: "Oracle ERP", category: "technology", aliases: ["Oracle Financials", "Oracle Fusion", "Oracle EBS"] },
  { name: "Microsoft Dynamics", category: "technology", aliases: ["Dynamics 365", "Dynamics NAV", "Dynamics AX"] },
  { name: "QuickBooks", category: "technology" },
  { name: "Xero", category: "technology" },
  { name: "ERP systems", category: "technology", aliases: ["ERP"] },
  { name: "Salesforce", category: "technology" },
  { name: "Machine learning", category: "technology", aliases: ["ML", "deep learning"] },
  { name: "Generative AI", category: "technology", aliases: ["LLMs", "large language models", "prompt engineering"] },

  // Data & analytics
  { name: "Microsoft Excel", category: "data", aliases: ["MS Excel", "advanced Excel", "spreadsheets"], exact: ["Excel"] },
  { name: "Power BI", category: "data", aliases: ["PowerBI"] },
  { name: "Tableau", category: "data" },
  { name: "Data analysis", category: "data", aliases: ["data analytics", "data analyst"] },
  { name: "Data visualisation", category: "data", aliases: ["data visualization", "dashboards", "dashboard reporting"] },
  { name: "Statistics", category: "data", aliases: ["statistical analysis"] },
  { name: "R", category: "data", aliases: ["RStudio"], caseSensitive: true },
  { name: "Data engineering", category: "data", aliases: ["ETL", "data pipelines"] },
  { name: "VBA", category: "data", aliases: ["Excel macros"] },
  { name: "Audit analytics", category: "data", aliases: ["ACL", "IDEA", "CaseWare"], caseSensitive: true },

  // Design
  { name: "UX design", category: "design", aliases: ["user experience", "UX research", "UI/UX"] },
  { name: "UI design", category: "design", aliases: ["user interface design"] },
  { name: "Figma", category: "design" },
  { name: "Adobe Creative Suite", category: "design", aliases: ["Photoshop", "Illustrator", "InDesign"] },
  { name: "Graphic design", category: "design" },

  // Sales & marketing
  { name: "Digital marketing", category: "sales_marketing", aliases: ["online marketing"] },
  { name: "SEO", category: "sales_marketing", aliases: ["search engine optimisation", "search engine optimization"] },
  { name: "Social media marketing", category: "sales_marketing", aliases: ["social media management"] },
  { name: "Content writing", category: "sales_marketing", aliases: ["copywriting", "content creation"] },
  { name: "Account management", category: "sales_marketing", aliases: ["key account management", "client relationship management"] },
  { name: "B2B sales", category: "sales_marketing", aliases: ["business-to-business sales"] },
  { name: "CRM", category: "sales_marketing", aliases: ["customer relationship management", "HubSpot"] },
  { name: "Market research", category: "sales_marketing" },
  { name: "Brand management", category: "sales_marketing", aliases: ["branding"] },

  // Operations
  { name: "Supply chain management", category: "operations", aliases: ["supply chain"] },
  { name: "Procurement", category: "operations", aliases: ["purchasing", "sourcing"] },
  { name: "Logistics", category: "operations" },
  { name: "Inventory management", category: "operations", aliases: ["stock control", "inventory control"] },
  { name: "Health and safety", category: "operations", aliases: ["HSE", "occupational health and safety", "NEBOSH"] },
  { name: "Quality management", category: "operations", aliases: ["quality control", "ISO 9001", "QA/QC"] },
  { name: "Facilities management", category: "operations" },

  // Languages
  { name: "English", category: "language", caseSensitive: true },
  { name: "Arabic", category: "language", caseSensitive: true },
  { name: "French", category: "language", caseSensitive: true },
  { name: "Hindi", category: "language", caseSensitive: true },
  { name: "Urdu", category: "language", caseSensitive: true },
  { name: "Malayalam", category: "language", caseSensitive: true },
  { name: "Tagalog", category: "language", aliases: ["Filipino"], caseSensitive: true },
  { name: "Spanish", category: "language", caseSensitive: true },
  { name: "German", category: "language", caseSensitive: true },
  { name: "Mandarin", category: "language", aliases: ["Chinese"], caseSensitive: true },
];

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Letters/digits on either side mean we are inside another word ("Go" in "Google").
const BEFORE = "(?<![\\p{L}\\p{N}])";
const AFTER = "(?![\\p{L}\\p{N}+#])";

type Matcher = { skill: SkillDefinition; patterns: RegExp[] };

const ACRONYM = /^[A-Z0-9&/#+.\-]{2,6}$/;

function isExactTerm(skill: SkillDefinition, term: string) {
  return Boolean(skill.caseSensitive) || ACRONYM.test(term) || (skill.exact ?? []).includes(term);
}

function termsOf(skill: SkillDefinition) {
  return [skill.name, ...(skill.aliases ?? []), ...(skill.exact ?? [])];
}

const MATCHERS: Matcher[] = SKILLS.map((skill) => ({
  skill,
  patterns: termsOf(skill).map((term) => {
    // Spaces and hyphens in a term match any run of spaces or hyphens.
    const body = escapeRegExp(term).replace(/[\s-]+/g, "[\\s\\-]+");
    return new RegExp(`${BEFORE}${body}${AFTER}`, isExactTerm(skill, term) ? "u" : "iu");
  }),
}));

/** Canonical skill names that appear anywhere in `text`, in dictionary order. */
export function detectSkills(text: string): string[] {
  if (!text) return [];
  const found: string[] = [];
  for (const { skill, patterns } of MATCHERS) {
    if (patterns.some((p) => p.test(text))) found.push(skill.name);
  }
  return found;
}

/** The canonical name for a skill the user typed, or their own wording if unknown. */
export function canonicalSkill(input: string): string {
  const cleaned = input.trim().replace(/\s+/g, " ");
  if (!cleaned) return "";
  const lower = cleaned.toLowerCase();
  for (const skill of SKILLS) {
    if (termsOf(skill).some((t) => (isExactTerm(skill, t) ? t === cleaned : t.toLowerCase() === lower))) return skill.name;
  }
  return cleaned;
}
