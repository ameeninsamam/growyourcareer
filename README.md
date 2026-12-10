# Grow Your Career

An AI-powered career platform for job seekers: a personal job-hunting command centre. **Current stage: Phases 1–6 built, and 7–8 partly, using transparent rules (no AI yet).** The recruiter side is on hold. The Claude API is added last.

**Live site:** https://growyourcareer.vercel.app (every upload to GitHub's `main` branch is published there automatically).

See [`docs/STRATEGY.md`](docs/STRATEGY.md) for the business evaluation, MVP, risks, costs and full roadmap.

## What works today

A multi-page app with a collapsible sidebar, global search, a notification bell, light and dark themes, and phone layouts:

| Page | What it does |
|---|---|
| **Overview** | Welcome, last search time, *Run search now*, five key figures, best opportunities, career insights (requested skills, common gaps, countries, salary benchmarks from published salaries only, CV tips), pipeline chart, recent activity |
| **Discover Jobs** | Search and filters (country, work arrangement, level, type, industry, company, date posted, visa sponsorship when the advert says so, salary shown), sorting, pages, saved searches |
| **Top Matches** | All jobs ranked by a transparent 100-point match (experience 25, skills 20, responsibilities 20, industry 15, seniority 10, preferences 10). Views: highest, worth prioritising, new, closing soon, recent. List or cards. Each row opens the full explanation |
| **My Applications** | Board with 9 stages (drag and drop, or a menu on each card), details panel (dates, contact, CV version sent, cover letter, notes, status history), follow-up reminders and an editable follow-up email draft, success-rate figures, and adding jobs found elsewhere by hand |
| **Resume Studio** | Tailored CV versions per job. Every suggestion shows original, proposed, reason and job requirement, with Approve, Reject or Edit. Only approved changes reach the final CV. Side-by-side view, missing keywords (you confirm each one in your own words), ATS readability checklist, cover letter draft, DOCX and PDF download, version history |
| **Career Assistant** | Answers common questions (what to prioritise, why a score, missing skills, countries, salary, interview prep, comparing two jobs) from your own data, and lists the evidence it used |
| **Job Sources** | Which sources are connected, planned, or not available without permission (LinkedIn, Indeed and others) |
| **Profile & Preferences** | CV upload, skills you confirm, career level, industries, salary expectation, data download and deletion |
| **Settings** | Theme, automation status, job alerts (pause, minimum score, countries, salary filter, follow-up reminders) |

**DEMO workspace:** visitors who aren't signed in see a fictional candidate with clearly labelled DEMO vacancies, applications and a tailored CV, so every feature can be tried. Their changes stay in their own browser.

**Never automatic:** nothing is applied for, sent or shared without the user. Scores are estimates, not predictions of being hired. Tailoring only rewrites, reorders or summarises what is already in the CV, and it never invents skills, employers, dates or results.

**Tests:** 103 automated tests, plus a 51-step browser test of the demo and signed-in flows (including checks that other users can't read your data).

## Job sources (Phase 2)

| Source | Coverage | Key needed? | Status |
|---|---|---|---|
| **Jobicy** | Remote jobs worldwide | No | On by default |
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
- No Gulf-specific job source yet (free options are scarce). This is a priority to solve.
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
