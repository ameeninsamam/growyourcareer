# CareerPilot

An AI-powered career platform for job seekers. **Current stage: Phases 1–2 done (job dashboard plus real job sources). Duplicate and expiry detection from Phase 3 are also done.** The recruiter side is on hold.

See [`docs/STRATEGY.md`](docs/STRATEGY.md) for the business evaluation, MVP, risks, costs and full roadmap.

## What works today

- Job dashboard with keyword search and filters for country, work arrangement, experience level, employment type, industry and "salary shown", plus sorting.
- Summary tiles (open vacancies, countries, remote roles, jobs with salary).
- Job detail pages showing salary, posting and closing dates, the description and skills.
- Expired vacancies are automatically hidden.
- Salaries are shown in their original currency and labelled as *published by employer* or *estimate*.
- JSON API at `/api/jobs`, which accepts the same filters as the dashboard.
- A "connector" system so new job sources can be added one file at a time (Phase 2).
- 26 automated tests: search and filters, both connectors (using example API responses), duplicate detection, and safety checks.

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
    jobs/
      types.ts              ← THE data model for a job (read this first)
      filters.ts            ← search, filter and sort logic (+ filters.test.ts)
      service.ts            ← collects jobs from all sources
      labels.ts             ← human-readable names for codes
      dedupe.ts             ← duplicate detection (+ dedupe.test.ts)
      sources/
        types.ts            ← the rules every job source must follow
        normalise.ts        ← cleans outside data (HTML, links, dates)
        jobicy-source.ts    ← Jobicy connector
        adzuna-source.ts    ← Adzuna connector
        sample-source.ts    ← the fictional sample jobs
        index.ts            ← list of active sources
docs/STRATEGY.md            ← business and technical plan
```

## Known limitations (honest list)

- **Live fetching has not yet been seen working against the real Jobicy and Adzuna servers.** The cloud workspace where this was built blocks those sites, so the connectors were tested with example responses in each API's documented format and a local mock server. The first time you run it on your computer, check that real jobs appear. If they don't, the dashboard shows a warning naming the source.
- The Adzuna connector was written from Adzuna's documented response format and has not yet been checked against a live response.
- No Gulf-specific job source yet (free options are scarce). This is a priority to solve.
- Jobs are cached in server memory, not yet in a database (Phase 3).
- A missing or expired job page shows "Page not found", but the server still returns HTTP status 200 instead of 404 (a side-effect of page streaming). Search engines will need this fixed before public launch.
- On phones, the filter panel appears above the results. A collapsible filter panel is a later polish item.
- The "My profile", "Resume Studio" and "Applications" menu items are greyed out until their phases.
