import Link from "next/link";
import { Badge, Card, CardHeader } from "@/components/ui";
import type { buildInsights } from "@/lib/insights/insights";

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const fmt = (n: number) => new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 }).format(n);

/** Market insights from the vacancies that best fit the profile. Shown on request (folded by default). */
export function CareerInsights({ insights }: { insights: ReturnType<typeof buildInsights> }) {
  return (
    <Card>
      <CardHeader title="Career insights" description={`Based on the ${insights.basis} vacancies that best fit your profile, not on the whole market`} />
      <div className="grid gap-6 p-5 md:grid-cols-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Most requested skills</h3>
          {insights.inDemand.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">Not enough vacancy detail yet.</p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-sm">
              {insights.inDemand.map((s) => (
                <li key={s.name} className="flex items-center justify-between gap-2">
                  <span className="text-slate-700">{s.name}</span>
                  <span className="flex items-center gap-2 text-xs text-slate-500">
                    {plural(s.count, "job")} {s.youHave ? <Badge tone="good">You have it</Badge> : <Badge>Not in CV</Badge>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Most common gaps</h3>
          {insights.missing.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">No recurring gaps found.</p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-sm">
              {insights.missing.map((m) => (
                <li key={m.name} className="flex items-center justify-between gap-2">
                  <span className="text-slate-700">{m.name}</span>
                  <span className="text-xs text-slate-500">
                    {plural(m.count, "job")}{m.required ? ` · required in ${m.required}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Where your matches are</h3>
          {insights.countries.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">Most matching jobs are remote with no fixed country.</p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-sm">
              {insights.countries.map((c) => (
                <li key={c.code} className="flex items-center justify-between gap-2">
                  <Link href={`/jobs?country=${c.code}`} className="text-slate-700 hover:underline">
                    {c.name}
                  </Link>
                  <span className="text-xs text-slate-500">
                    {plural(c.count, "job")} · best {c.best}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Salary benchmarks</h3>
          {insights.salaries.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">
              Not enough published salaries among your matches to give a reliable figure (we need at least 3 in one currency).
            </p>
          ) : (
            <>
              <ul className="mt-2 space-y-1.5 text-sm">
                {insights.salaries.map((s) => (
                  <li key={s.currency} className="flex items-center justify-between gap-2">
                    <span className="text-slate-700">
                      {s.currency} {fmt(s.median)} <span className="text-xs text-slate-500">median / year</span>
                    </span>
                    <span className="text-xs text-slate-500">
                      {fmt(s.low)}–{fmt(s.high)} · {plural(s.count, "job")}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] text-slate-400">From salaries published by employers in these adverts. A small sample, not verified market data.</p>
            </>
          )}
        </div>
      </div>
      {insights.tips.length > 0 && (
        <div className="border-t border-slate-100 p-5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Suggested improvements to your master CV</h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
            {insights.tips.map((t, i) => (
              <li key={i}>{t.text}</li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-slate-500">
            <Link href="/welcome" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
              Re-run the guided setup
            </Link>{" "}
            or{" "}
            <Link href="/resume" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
              open Resume Studio
            </Link>
            .
          </p>
        </div>
      )}
    </Card>
  );
}
