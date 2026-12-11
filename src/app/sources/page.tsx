import type { Metadata } from "next";
import { CheckCircle2, CircleDashed, KeyRound, Lock } from "lucide-react";
import { Badge, Card, CardHeader, PageHeader } from "@/components/ui";
import { formatAgo } from "@/lib/format";
import { LIVE_SOURCES } from "@/lib/jobs/sources";
import { configuredBoards } from "@/lib/jobs/sources/employer-boards";
import { getNow, getScoredJobs } from "@/lib/workspace/server";

export const metadata: Metadata = { title: "Job Sources — Grow Your Career" };

/**
 * An honest list of where vacancies come from. We only use official APIs, public feeds and
 * employers' own public job boards, and never scrape sites whose terms forbid it.
 */

const PLANNED = [
  { name: "Careerjet", note: "Job search API with Gulf country sites. Needs a free partner account; its terms ask for the visitor's details on each search, so it needs a different design." },
  { name: "Remotive", note: "Free remote-jobs API. Its terms require linking back and limit request frequency." },
  { name: "Arbeitnow", note: "Free job board API, mostly Europe." },
  { name: "Employer RSS / XML feeds", note: "Some employers and recruiters offer feeds you can subscribe to." },
  { name: "Government job portals", note: "Several countries publish official vacancy data. We'll check each portal's licence first." },
];

const RESTRICTED = [
  { name: "LinkedIn", note: "Its job APIs are for approved partners only, and its user agreement forbids scraping." },
  { name: "Indeed", note: "It no longer offers a public job-search API to new developers. Access needs a partnership." },
  { name: "Glassdoor", note: "Its public API has been discontinued." },
  { name: "Bayt, GulfTalent, Naukrigulf, Foundit", note: "We know of no public job-search API. They'd need a data or affiliate agreement." },
  { name: "Google Jobs", note: "Google offers no public API for searching its job listings, and its terms forbid scraping results." },
];

export default async function JobSources() {
  const [now, catalogue] = await Promise.all([getNow(), getScoredJobs()]);
  const status = new Map(catalogue.sources.map((s) => [s.id, s]));

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <PageHeader
        title="Job Sources"
        description="Where your vacancies come from. We only use official APIs, public feeds and employers' own job boards, and never scrape websites that don't allow it."
      />

      <Card>
        <CardHeader
          title="Connected sources"
          description={`Searched about once an hour${catalogue.lastUpdated ? `, last ${formatAgo(catalogue.lastUpdated, now)}` : ""}. Duplicates across sources are merged (${catalogue.duplicatesRemoved} this time).`}
        />
        <ul className="divide-y divide-slate-100">
          {LIVE_SOURCES.map((s) => {
            const st = status.get(s.id);
            const enabled = s.isEnabled();
            return (
              <li key={s.id} className="flex items-start gap-4 px-5 py-4">
                {!enabled ? (
                  <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" />
                ) : st?.ok ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                ) : (
                  <CircleDashed className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {s.homepage ? (
                      <a href={s.homepage} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-slate-900 hover:underline">
                        {s.name}
                      </a>
                    ) : (
                      <span className="text-sm font-medium text-slate-900">{s.name}</span>
                    )}
                    {!enabled ? <Badge>Needs an API key</Badge> : st?.ok ? <Badge tone="good">Connected · {st.jobCount} vacancies</Badge> : <Badge tone="bad">Not reachable{st?.error ? "" : " yet"}</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{s.licence.notes}</p>
                  {!enabled && s.id === "adzuna" && (
                    <p className="mt-1 text-xs text-slate-500">
                      To switch it on, add <code>ADZUNA_APP_ID</code> and <code>ADZUNA_APP_KEY</code> (free from developer.adzuna.com) in Vercel. It doesn&apos;t cover the Gulf.
                    </p>
                  )}
                  {!enabled && s.id === "jooble" && (
                    <p className="mt-1 text-xs text-slate-500">
                      Covers the UAE, Qatar, Saudi Arabia, Kuwait, Bahrain and Oman. To switch it on, request a free key at jooble.org/api/about and add it in Vercel as <code>JOOBLE_API_KEY</code>.
                    </p>
                  )}
                  {s.id === "employers" && (
                    <details className="mt-1 text-xs text-slate-500">
                      <summary className="cursor-pointer">Employers checked ({configuredBoards().length})</summary>
                      <p className="mt-1">
                        {configuredBoards().map((b) => b.company).join(", ")}. Only their Gulf-based vacancies are shown. More can be added with <code>EMPLOYER_BOARDS</code> in Vercel.
                      </p>
                    </details>
                  )}
                  {st && !st.ok && st.error && <p className="mt-1 text-xs text-red-600">{st.error}</p>}
                </div>
              </li>
            );
          })}
          <li className="flex items-start gap-4 px-5 py-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-slate-900">DEMO data</span>
                <Badge tone="demo">DEMO</Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Fictional vacancies at fictional companies, shown only in the DEMO workspace (or when every live source is down), so you can try every feature. Never real.
              </p>
            </div>
          </li>
        </ul>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader title="Planned legitimate sources" description="Next on the roadmap, each after checking its terms" />
          <ul className="divide-y divide-slate-100">
            {PLANNED.map((p) => (
              <li key={p.name} className="flex gap-3 px-5 py-3">
                <CircleDashed className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div>
                  <p className="text-sm font-medium text-slate-800">{p.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{p.note}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Not available without an agreement" description="We won't collect from these unless the site gives permission" />
          <ul className="divide-y divide-slate-100">
            {RESTRICTED.map((p) => (
              <li key={p.name} className="flex gap-3 px-5 py-3">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div>
                  <p className="text-sm font-medium text-slate-800">{p.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{p.note}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
            Found a job on one of these sites? Save it to <strong>Applications</strong> by hand and still use the Resume Studio and tracker for it.
          </p>
        </Card>
      </div>
    </div>
  );
}
