# Grow Your Career

An AI-powered career platform for job seekers: a personal job-hunting command centre. **Current stage: Phases 1–6 built, and 7–8 partly, using transparent rules (no AI yet).** The recruiter side is on hold. The Claude API is added last.

**Live site:** https://growyourcareer.vercel.app (every upload to GitHub's `main` branch is published there automatically).

See [`docs/STRATEGY.md`](docs/STRATEGY.md) for the business evaluation, MVP, risks, costs and full roadmap.

## What works today

Built around one idea: **the app does the work, you make the decisions.** Four main sections (Home, Discover, Applications, Profile), with advanced tools under "More". Phones get a bottom tab bar. Light and dark themes.

| Page | What it does |
|---|---|
| **Guided setup** (`/welcome`) | Upload your CV once. We read your name, location, roles, years of experience, career level, skills, education and certifications from it (transparent rules, not AI yet) and show where each came from. You correct it, confirm what you're looking for (optional), and add suggested related job titles. Nothing is saved until you finish. |
| **Home** | Answers four questions: your **next step** (the single most valuable action: interview prep, a due follow-up, a closing deadline, an application to approve or submit, or a strong new match), what suits you best, what's new, and what's waiting for your approval |
| **Discover** | Searched automatically; duplicates and expired adverts removed. Shows **strong matches only** by default, with one click to widen to potential matches or all jobs. Every card says why it ranks where it does and its main gap. Filters fold away under "Refine". (Old Top Matches links lead here.) |
| **Job page** | Overview, salary and location, match score with reasons and missing requirements (required vs preferred), company box (no guessed facts), original description, source and application link, and one main button: **Prepare my application** |
| **Prepare my application** | One action: reads the job, picks relevant evidence from your CV, drafts a tailored CV and cover letter, runs ATS readability and **fact checks**, and saves both against the vacancy. You review and edit, approve, apply on the employer's site, then press "I've submitted it". Nothing is ever sent for you. |
| **Applications** | 9-stage board; each card shows its next step. Moving to Applied, Assessment or Interview sets a follow-up reminder automatically (7, 5 and 2 days), never overwriting a future date you chose. Details panel, follow-up email draft, success figures, manual jobs |
| **Profile** | Your details, CV files, confirmed skills, preferences, career insights (folded away), data download and deletion. Visitors see the DEMO profile. |
| **More** | Resume Studio (all CV versions, same review screen plus fact-check tab), Career Assistant, Job sources, Settings |

**Fact check:** compares the final CV and cover letter with your master CV and your confirmed profile. New skills, figures, qualifications or changed job titles/dates are flagged as problems, and approval is blocked until they're fixed. Your own additions and edits are accepted but listed for you to double-check.

**Notifications:** only three kinds, each shown once: deadlines for jobs you saved or started (within 3 days), follow-ups that are due, and up to 5 strong new matches above your alert threshold.

**DEMO workspace:** visitors who aren't signed in see a fictional candidate with clearly labelled DEMO vacancies, applications and a tailored CV, so every feature can be tried. Their changes stay in their own browser.

**Never automatic:** nothing is applied for, sent or shared without the user. Scores are estimates, not predictions of being hired. Tailoring only rewrites, reorders or summarises what is already in the CV, and it never invents skills, employers, dates or results.

**Tests:** 140 automated tests, plus browser tests of the demo and signed-in flows on desktop and phone (guided setup, preparing and submitting an application, automatic reminders, database checks, and checks that other users can't read your data).

## Job sources (Phase 2)

| Source | Coverage | Key needed? | Status |
|---|---|---|---|
| **Jobicy** | Remote jobs worldwide | No | On by default |
| **Gulf employer careers pages** | Gulf-based vacancies from employers' own public job boards (Greenhouse, Lever, Ashby, SmartRecruiters, Workable). Starting list of 16 employers; add more with `EMPLOYER_BOARDS` | None | On |
| **Jooble** | Job search in the UAE, Qatar and Saudi Arabia (Kuwait, Bahrain, Oman with `JOOBLE_COUNTRIES`) | Free key (`JOOBLE_API_KEY`) | Off until you add a key |
| **Adzuna** | Jobs in about 19 countries (UK, US, India, Singapore and others; **not** the Gulf) | Free key | Off until you add a key |
| Sample data | Fictional | No | Shown automatically **only** if every live source fails (with a clear warning), or if you set `SHOW_SAMPLE_JOBS=true` |

- Each source is fetched **at most once an hour** (cached on the server), as Jobicy's terms require.
- Every job shows its source ("via Jobicy"), as the sources' terms require, and links to the original listing.
- **Duplicates** (the same job on several sources, even with "(m/f/d)" or "Ltd." differences) are merged into one, with "also listed on" links.
- **Expired** jobs are hidden.
- Job text from outside sources is cleaned: HTML becomes plain text, and dangerous links are rejected.

## Database (Phase 3)

Jobs are stored in Supabase (PostgreSQL):
- The first visitor after an hour triggers a background refresh. The database makes sure each source is fetched **at most once an hour**, even if many people visit at once.
- Every import is logged in `job_import_runs` (an audit trail).
- **Row Level Security:** the public can only *read open jobs*. Writing, the import log and the import functions are server-only.
- Old jobs are cleaned up automatically: 30 days after closing, or 45 days after a source last listed them.
- If the database isn't configured, is empty, or is unreachable, the app fetches directly from the sources, so the site keeps working.
- **Health check:** open `/api/status` to see whether the database settings are present and correct, whether the tables exist, and the latest imports. It never shows keys.

**Setting up the database** (one time): open the Supabase dashboard → **SQL Editor** → **New query**, paste the whole of `supabase/migrations/0001_jobs.sql`, and click **Run**. Then add these two settings in Vercel (Project → Settings → Environment Variables) and redeploy:

| Name | Where to find it in Supabase | Secret? |
|---|---|---|
| `SUPABASE_URL` | Project Settings → Data API → Project URL | No |
| `SUPABASE_SECRET_KEY` | Project Settings → API Keys → Secret keys | **Yes: server only, never share** |

### Settings (`.env.local`)
Copy `.env.example` to a new file named `.env.local` and fill in what you need. `.env.local` holds secrets and is never uploaded to GitHub.

To switch on Adzuna:
1. Register at https://developer.adzuna.com/ (free).
2. Put your App ID and App Key into `.env.local`.
3. Restart `npm run dev`.

## Workspace setup (Phases 5–8)

One more database script is needed for saved jobs, applications, CV versions and settings:
Supabase → **SQL Editor** → **New query** → paste all of `supabase/migrations/0003_workspace.sql` → **Run**. Until then, signed-in users see a yellow "one setup step left" notice.

A daily scheduled search runs at about 04:17 UTC (`vercel.json`, Vercel's free cron). Optional: add a `CRON_SECRET` environment variable in Vercel so only Vercel's scheduler can trigger it.

## Accounts and CVs (Phase 4)

**One-time setup (in the browser):**
1. Supabase → **SQL Editor** → **New query** → paste all of `supabase/migrations/0002_profiles.sql` → **Run**.
2. Vercel → Settings → Environment Variables: add `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (the *publishable* key, `sb_publishable_…`) and `NEXT_PUBLIC_SUPABASE_URL` (the project URL without `/rest/v1/`). Then redeploy.
3. Supabase → **Authentication** → **URL Configuration**: Site URL `https://growyourcareer.vercel.app`, Redirect URL `https://growyourcareer.vercel.app/**`.
4. Check `/api/status`: `accounts.setupRun` should be `true` and `cvStorage` `private (correct)`.

**How your data is protected:** each user can only reach their own profile, CVs and activity log (Row Level Security, tested with two users). CV files are in a private storage folder per user; downloads use links that expire after 60 seconds. Files are checked by their content (not just the name), limited to 4 MB, and the original is never changed.

**No AI yet.** Skills are suggested by matching your CV text against the skills dictionary, and nothing is added without your tick. AI reading of CVs comes once the Claude API key is added.

**Email limits:** Supabase's built-in email service is for testing only. It sends just a few emails per hour, and only to addresses of members of your Supabase team. Before inviting real users, connect a proper email service (for example Resend's free tier) under Supabase → Authentication → Emails → SMTP settings.

## Run it on your own computer

You need **Node.js 22 or newer** (download the "LTS" version from nodejs.org) and **Git**.

1. Open a terminal in the project folder.
2. Install the libraries the project uses (only needed once, and again whenever `package.json` changes):

```bash
npm install
```

3. Start the development server:

```bash
npm run dev
```

4. Open http://localhost:3000 in your browser. Press `Ctrl + C` in the terminal to stop the server.

Other useful commands:

```bash
npm test
```
Runs the automated tests.

```bash
npm run lint
```
Checks the code for common mistakes.

```bash
npm run build
```
Builds the production version. If this succeeds, the app is ready to deploy.

## Project layout (what each folder is for)

```
src/
  app/                      ← pages (each folder = a web address)
    page.tsx                ← Overview at "/"
    jobs/, matches/         ← Discover Jobs, job detail, Top Matches
    applications/           ← My Applications board
    resume/                 ← Resume Studio
    assistant/, sources/, settings/, profile/, login/
    actions/                ← server actions: save marks, applications, CV versions, alerts, tailoring, assistant
    api/                    ← /api/jobs, /api/status, /api/cron/refresh (daily search)
  components/
    shell/                  ← sidebar, top bar, notifications, theme
    ui.tsx                  ← buttons, cards, badges, score pill (the design system)
    workspace/provider.tsx  ← the user's saved jobs, applications, CV versions and alerts (shared by all pages)
    overview/, jobs/, applications/, resume/, assistant/, settings/
  lib/
    jobs/                   ← job model, sources, filters, duplicates, database store
    matching/               ← the 100-point matching engine (+ score.test.ts)
    resume/                 ← CV sections, tailoring rules, ATS checklist, cover letter, DOCX/PDF export (+ tests)
    insights/, assistant/   ← career insights and the rule-based assistant (+ tests)
    workspace/              ← demo data, workspace types, server loading
    talent/skills.ts        ← skills dictionary
    profile/, cv/, auth/, db/
supabase/migrations/        ← database setup scripts (paste into Supabase SQL Editor, in order)
docs/STRATEGY.md            ← business and technical plan
```

## Known limitations (honest list)

- Jobicy and the Supabase database are confirmed working on the live site.
- The Adzuna connector was written from Adzuna's documented response format and has not yet been checked against a live response.
- Gulf coverage is still limited: employer careers pages cover only the employers on our list, and Jooble needs a key. Both were built from the services' published formats and tested against stand-in servers; the live site's `/api/status` shows which employer boards really answered.
- On the very first visit after setup, jobs are fetched directly while the database fills; from the next visit they come from the database.
- Search and filtering still happen in the app over up to 3,000 stored jobs. This is fine for now; it moves into the database when the job count grows.
- A missing or expired job page shows "Page not found", but the server still returns HTTP status 200 instead of 404 (a side-effect of page streaming). Search engines will need this fixed before public launch.
- Tailoring, insights and the assistant use transparent rules for now. They're useful but simpler than AI. Mock interviews with feedback, voice practice and richer rewriting come with the Claude API.
- PDF downloads use a standard font that can't show Arabic script (those characters appear as "?", and the app warns you). The DOCX download handles them.
- Job alerts appear in the app only. Email alerts need an email service.
- In the DEMO workspace, changes are kept only in that browser.
- Sign-in links must be opened in the same browser that requested them.
- Scanned (image-only) PDF CVs can't be read yet; the app says so and asks for a Word or text-based PDF.
- Skill suggestions only find skills in the dictionary, and two-column CV layouts may be read in a jumbled order (you can see the text we read).
