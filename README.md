# CareerPilot

An AI-powered career platform for job seekers. **Current stage: Phases 1–3 done (job dashboard, real job sources, database storage).** The recruiter side is on hold.

**Live site:** https://growyourcareer.vercel.app (every upload to GitHub's `main` branch is published there automatically).

See [`docs/STRATEGY.md`](docs/STRATEGY.md) for the business evaluation, MVP, risks, costs and full roadmap.

## What works today

- Job dashboard with keyword search and filters for country, work arrangement, experience level, employment type, industry and "salary shown", plus sorting.
- Summary tiles (open vacancies, countries, remote roles, jobs with salary).
- Job detail pages showing salary, posting and closing dates, the description and skills.
- Expired vacancies are automatically hidden.
- Salaries are shown in their original currency and labelled as *published by employer* or *estimate*.
- JSON API at `/api/jobs`, which accepts the same filters as the dashboard.
- A "connector" system so new job sources can be added one file at a time (Phase 2).
- 32 automated tests: search and filters, both connectors (using example API responses), duplicate detection, database conversion, and safety checks.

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
    page.tsx                ← the dashboard at "/"
    jobs/[id]/page.tsx      ← one job's detail page at "/jobs/<id>"
    api/jobs/route.ts       ← JSON API at "/api/jobs"
    layout.tsx              ← header and footer shared by every page
    loading.tsx, not-found.tsx
  components/               ← reusable pieces of UI (job card, filters, badges)
  lib/
    format.ts               ← how salaries and dates are displayed
    db/
      supabase-server.ts    ← server-only database connection (uses the secret key)
      job-rows.ts           ← converts jobs to/from database rows (+ job-rows.test.ts)
    jobs/
      types.ts              ← THE data model for a job (read this first)
      filters.ts            ← search, filter and sort logic (+ filters.test.ts)
      service.ts            ← collects jobs (database first, sources as fallback)
      store.ts              ← reads/saves jobs in the database, hourly refresh
      labels.ts             ← human-readable names for codes
      dedupe.ts             ← duplicate detection (+ dedupe.test.ts)
      sources/
        types.ts            ← the rules every job source must follow
        normalise.ts        ← cleans outside data (HTML, links, dates)
        jobicy-source.ts    ← Jobicy connector
        adzuna-source.ts    ← Adzuna connector
        sample-source.ts    ← the fictional sample jobs
        index.ts            ← list of active sources
supabase/migrations/        ← database setup scripts (paste into Supabase SQL Editor)
docs/STRATEGY.md            ← business and technical plan
```

## Known limitations (honest list)

- **Live fetching has not yet been seen working against the real Jobicy and Adzuna servers.** The cloud workspace where this was built blocks those sites, so the connectors were tested with example responses in each API's documented format and a local mock server. The first time you run it on your computer, check that real jobs appear. If they don't, the dashboard shows a warning naming the source.
- The Adzuna connector was written from Adzuna's documented response format and has not yet been checked against a live response.
- No Gulf-specific job source yet (free options are scarce). This is a priority to solve.
- The database code was tested here against PostgreSQL 17 and PostgREST (the same software Supabase uses) with Supabase's standard roles, not against your actual Supabase project. Confirm on the live site after setup: `/api/jobs` should show `"storage":"database"`.
- On the very first visit after setup, jobs are fetched directly while the database fills; from the next visit they come from the database.
- Search and filtering still happen in the app over up to 3,000 stored jobs. This is fine for now; it moves into the database when the job count grows.
- A missing or expired job page shows "Page not found", but the server still returns HTTP status 200 instead of 404 (a side-effect of page streaming). Search engines will need this fixed before public launch.
- On phones, the filter panel appears above the results. A collapsible filter panel is a later polish item.
- The "My profile", "Resume Studio" and "Applications" menu items are greyed out until their phases.
