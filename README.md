# CareerPilot

An AI-powered career and talent platform. **Current stage: Phase 1, the job dashboard.**

See [`docs/STRATEGY.md`](docs/STRATEGY.md) for the business evaluation, MVP, risks, costs and full roadmap.

## What works today (Phase 1)

- Job dashboard with keyword search and filters for country, work arrangement, experience level, employment type, industry and "salary shown", plus sorting.
- Summary tiles (open vacancies, countries, remote roles, jobs with salary).
- Job detail pages showing salary, posting and closing dates, the description and skills.
- Expired vacancies are automatically hidden.
- Salaries are shown in their original currency and labelled as *published by employer* or *estimate*.
- JSON API at `/api/jobs`, which accepts the same filters as the dashboard.
- A "connector" system so new job sources can be added one file at a time (Phase 2).
- 10 automated tests for the search and filter logic.

**The vacancies are fictional sample data.** The app says so clearly. Real sources are connected in Phase 2.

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
      sources/
        types.ts            ← the rules every job source must follow
        sample-source.ts    ← the fictional sample jobs
        index.ts            ← list of active sources
docs/STRATEGY.md            ← business and technical plan
```

## Known limitations (honest list)

- Sample data only; there are no real vacancies yet.
- Jobs are read from the source on every page view. This is fine for sample data, but Phase 3 stores them in a database.
- A missing or expired job page shows "Page not found", but the server still returns HTTP status 200 instead of 404 (a side-effect of page streaming). Search engines will need this fixed before public launch.
- On phones, the filter panel appears above the results. A collapsible filter panel is a later polish item.
- The "My profile", "Resume Studio" and "Applications" menu items are greyed out until their phases.
