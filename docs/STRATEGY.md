# Grow Your Career — Strategy, MVP and Roadmap

*Product name: "Grow Your Career" (chosen Dec 2026). It appears in the header and page title.
*Prepared December 2026. Prices change. Check each provider's pricing page before you commit money.*

---

## 1. Evaluation of the business concept

**Verdict: the problem is real and the market is large, but it is crowded. You can win only with a narrow, excellent starting point, not by building everything.**

What's strong:
- **Two-sided value.** Job seekers and recruiters both pay for this kind of help today, through resume writers, coaches, job-board subscriptions and recruiter seats.
- **Trust as a feature.** Most AI resume tools quietly invent achievements. Your rule that *every change is shown, explained and approved, and nothing is invented* is a real differentiator. It also protects you legally and protects your users' reputations.
- **Skills-based matching** (looking past job titles) is where recruiting is heading, and it gets better the more data you hold.

What's hard:
- **Competition.** LinkedIn, Indeed, Teal, Jobscan, Kickresume, Huntr and many AI start-ups already cover parts of this. "Everything in one platform" is not a reason to switch on day one. *One feature that is clearly better* is.
- **Job data is the bottleneck.** Good, legal, global job data is expensive or limited (see Risks). A job platform with stale or thin listings loses users quickly.
- **Two-sided marketplaces are slow to start.** Recruiters will not pay until there are candidates, and candidates will not consent to be found until recruiters are there. **Start with job seekers only.**
- **Regulation.** AI used in hiring is treated as "high-risk" under the EU AI Act, and New York City's Local Law 144 requires bias audits for automated hiring tools. Privacy laws (GDPR, the UK GDPR, Qatar's PDPPL, the UAE's PDPL) all apply to CVs. This is manageable for job-seeker tools and much heavier for recruiter screening tools.

## 2. Strongest differentiating features

Ranked by how much they set you apart and how soon you can build them:

1. **Honest AI Resume Studio with an approval workflow.** For each proposed change: original text → proposed text → the reason → the job requirement it serves → approve, edit or reject. Fabrication is blocked by design. **This is your wedge product.**
2. **Transparent match explanation.** "You match 7 of 10 requirements. Missing: CISA (you could take it in about 6 months). Your SOX testing experience transfers to their ITGC requirement." This is explainable and is never presented as a hiring guarantee.
3. **Capability-based career mapping.** "Your audit background also fits Risk, Compliance, Internal Controls and Process Improvement roles," with alternative job titles.
4. **Regional depth (GCC first).** Global players serve Qatar, the UAE and Saudi Arabia poorly: salary norms, visa and sponsorship questions, nationalisation programmes (Qatarisation, Emiratisation, Saudisation), and local employers. Being the best tool for the Gulf beats being the 50th global tool.
5. **An assistant that orchestrates.** Later, one conversation coordinates search, matching, tailoring and interview preparation.

## 3. Recommended MVP

**The MVP is "the honest resume tailor for job seekers".** A user should be able to:

1. Browse and search real vacancies (Phases 1–3).
2. Upload a CV, which becomes a structured profile they verify (Phase 4).
3. See an explained match score for any vacancy (Phase 5).
4. Tailor their resume for that vacancy with change-by-change approval, then download an ATS-friendly DOCX or PDF (Phase 6).
5. Generate a cover letter from approved content only (Phase 7).

That loop (*find job → see fit → tailor honestly → apply yourself*) is complete, useful and sellable. Everything else waits.

**Launch focus:** finance, audit, risk and compliance professionals in the GCC, plus remote roles. You know this domain, which makes testing quality far easier. Broaden after the loop works.

## 4. Simplest technical architecture

```
Browser ──► Next.js app on Vercel (pages + API routes, TypeScript, Tailwind)
               │
               ├── Supabase: Postgres database, Auth, private Storage for CVs,
               │             Row Level Security so users only see their own data
               ├── Claude API (server-side only; API key never reaches the browser)
               └── Job source connectors (one file per source) ── run on a schedule
                      (Vercel Cron or a Supabase scheduled function)
```

Why this shape:
- **One codebase, one language (TypeScript).** That's easier for a beginner and for AI-assisted coding.
- **Supabase** gives you the database, logins, file storage and security rules in one free-tier product. Row Level Security means that even if the app code has a bug, the *database* refuses to show user A's CV to user B.
- **Connectors behind one interface** (`src/lib/jobs/sources/types.ts`, already built). Adding or removing a job source never touches the rest of the app.
- **No microservices, no queues and no Kubernetes** until real traffic demands them.

## 5. Risks

### Data licensing (the biggest risk)
| Source type | Status |
|---|---|
| LinkedIn, Indeed, Glassdoor, Bayt, GulfTalent, Naukrigulf | **Do not scrape.** Their terms forbid it. Use only through official partner programmes if you're ever accepted. |
| Official job APIs (e.g. Adzuna, USAJobs, the Reed API, Jooble) | Usable within their terms. Usually attribution is required, there are rate limits, and some restrict commercial use or require linking back. **Read each one's terms before connecting.** |
| Public applicant-tracking job boards (Greenhouse, Lever, Ashby, Workable, SmartRecruiters public endpoints) | Commonly used for public postings. Check each provider's terms, link to the original posting, and don't republish full descriptions where that's restricted. |
| Remote-job feeds | **Jobicy:** allowed in your own product with attribution and its original URL, polled at most hourly (connected). **Remotive:** *rejected*: its terms forbid showing its jobs to collect sign-ups, and commercial use needs their paid API. **Arbeitnow:** terms not yet reviewed. |
| Company career pages | Only where robots.txt and the site's terms allow it. Prefer their applicant-tracking feed. |

Every connector records its licence terms in code (`licence` field). **No new source goes live without its terms being checked.**

### Technical
- **AI accuracy.** Claude can misread a CV or overstate a match. Mitigations: users verify the extracted profile, every suggestion needs approval, scores show their reasoning, and there are tests built from real (anonymised) CVs.
- **Fabrication.** This is enforced by prompt design *and* code: proposed text is checked against the verified profile, and anything unsupported is flagged as "needs your confirmation".
- **PDF/DOCX parsing.** Complex CV layouts (columns, tables, images) extract badly. Plan time for this.
- **Duplicates.** The same job is posted on many sites. This needs fuzzy matching on company, title and location (Phase 3).

### Commercial and legal
- **Privacy.** CVs contain sensitive personal data. You need a privacy policy, a data processing agreement with each vendor, a delete-my-data function, and a data-residency decision. Get a lawyer's review before taking paying users.
- **Recruiter side.** This carries high regulatory risk (EU AI Act high-risk category, NYC bias audits, anti-discrimination law). That's why it comes late, and why it must never auto-reject.
- **Unit economics.** AI costs scale with usage. The free tier must have limits.
- **Vercel's free (Hobby) plan is for non-commercial use.** You'll need Vercel Pro once you charge money.

## 6. Minimum infrastructure costs

| Stage | Item | Monthly cost (USD) |
|---|---|---|
| **Building (Phases 1–6)** | Vercel Hobby, Supabase Free, GitHub Free | **$0** |
| | Claude API during development | roughly $5–20 (pay as you go) |
| | Domain name | roughly $1 (≈$12/year) |
| **Private beta (≈100 users)** | Same free tiers | $0 |
| | Claude API | roughly $10–60 |
| **Commercial launch** | Vercel Pro | $20 per member |
| | Supabase Pro (backups, no project pausing) | $25 |
| | Claude API | variable (see below) |
| | Paid job API (if needed) | $0 to several hundred |
| | **Realistic floor** | **≈ $50–100 a month plus AI usage** |

**Claude API cost per action** (current prices; one tailoring request ≈ 6,000 input tokens for the CV, vacancy and instructions, plus ≈ 2,000 output tokens; thinking tokens add to the output):

| Model | Input / output per million tokens | ≈ cost per tailoring |
|---|---|---|
| Claude Opus 5.5 (highest quality) | $4 / $20 | ≈ $0.06 |
| Claude Sonnet 5.5 | $2 / $10 | ≈ $0.03 |
| Claude Haiku 5.5 (fast, simple tasks) | $0.10 / $0.50 | ≈ $0.002 |

Batch requests (for non-urgent work such as nightly job analysis) are 50% cheaper, and reusing the same instructions across requests (prompt caching) cuts input costs further. **Which model handles which task is your decision.** We'll measure quality against cost on real CVs in Phase 5 before choosing.

## 7. Phased roadmap with realistic milestones

Times assume around 10 hours a week of AI-assisted work by a beginner.

| Phase | Deliverable | Done when… | Est. time |
|---|---|---|---|
| **1 ✅** | Job dashboard (search, filters, details, API, tests) | builds, tests pass, works in a browser | done |
| **2 ✅** | Licensed job sources: Jobicy (live, free) and Adzuna (needs free key) | real vacancies on the dashboard, attribution shown | done; confirmed live on Vercel |
| **3 ✅** | Supabase database, hourly refresh, import log, Row Level Security, cleanup | jobs stored; the same job from two sources shown once | done; confirmed live (100 jobs stored) |
| **4 ✅** (AI part later) | Sign-up/login, CV upload (private storage), profile the user verifies, data download and deletion. AI extraction is added once the Claude API key is set up. | user uploads a CV, corrects the profile, can delete everything | sign-in confirmed live; CV upload to confirm |
| **5 ✅** (rules) | Explained 100-point match scores, Top Matches, insights | each job shows score, matched and missing skills, and reasons | done (tested locally) |
| **6 ✅** (rules) | **Resume Studio** with approval workflow, versions, DOCX/PDF export | tailored resume containing only approved changes | done (tested locally); AI rewriting later |
| **6½ ✅** (rules) | **AI-first workflow**: 4-item navigation, guided setup from the CV, Home "next step", strong-matches-first Discover, one-click *Prepare my application* with fact check, automatic follow-up reminders, fewer notifications | a new user goes from CV to a checked, approved application in a few clicks | done (tested locally); AI reading of CVs and writing later |
| **7 ½** | Cover letter and follow-up email drafts (done, with [prompts] for the user); application-question answers | generated from approved profile content only | rest with AI |
| — | **Private beta with 20–50 real users** | feedback collected and fixed | 2–4 weeks |
| **8 ½** | Application tracker (done: board, reminders, history, success rates) and interview coach (rule-based questions done; mock interviews with AI later) | pipeline board, reminders, mock-interview chat | AI part later |
| 9 | Company research and networking drafts (always user-approved) | drafts only, nothing sent automatically | 2–3 weeks |
| 10 | ~~Recruiter dashboard~~ **On hold by decision (Dec 2026).** Job-seeker product first. | — | — |
| 11 | Subscriptions, usage limits, billing | Stripe or a regional payment provider | 2–3 weeks |
| 12 | Commercial launch and expansion | — | ongoing |

**Decision (Dec 2026):** the Claude API is set up last. Until then features use transparent rules (for example, the skills dictionary); AI improves them later without changing how they work for the user.

**Realistic MVP (Phases 1–7 plus beta): about 4–6 months.**

## 8. Features to postpone

| Postpone | Until | Why |
|---|---|---|
| Recruiter dashboard and candidate search | after product–market fit with job seekers | marketplace chicken-and-egg problem, heavy regulation |
| Voice mock interviews | after text interviews work | cost and complexity |
| Finding recruiter contacts, networking automation | Phase 9 at the earliest, drafts only | privacy and anti-spam law, platform terms |
| Salary benchmarking with "verified" data | once a licensed salary dataset exists | you have no verified data source yet; estimates must be labelled |
| Talent-intelligence knowledge graph | grow it gradually from Phase 5 | starts as a simple skills/titles table, not a graph database |
| Multi-language interface (e.g. Arabic) | after launch | right-to-left layout and translation quality need dedicated work |
| Payments | Phase 11 | as you specified |
| Mobile app | after launch | the responsive web app covers phones |
