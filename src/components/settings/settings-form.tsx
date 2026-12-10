"use client";

import Link from "next/link";
import { useState } from "react";
import { useWorkspace } from "@/components/workspace/provider";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { Button, Card, CardHeader, cn, inputClass } from "@/components/ui";
import { countryCodeFromName, countryName } from "@/lib/jobs/labels";
import type { AlertSettings } from "@/lib/workspace/types";

export function SettingsForm({ lastSearched, dbConnected }: { lastSearched: string | null; dbConnected: boolean }) {
  const { alerts, saveAlerts, mode, resetDemo } = useWorkspace();
  const [form, setForm] = useState<AlertSettings>(alerts);
  const [countriesText, setCountriesText] = useState(alerts.countries.map(countryName).join(", "));
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    const names = countriesText.split(",").map((s) => s.trim()).filter(Boolean);
    const codes: string[] = [];
    const unknown: string[] = [];
    for (const n of names) {
      const code = /^[A-Za-z]{2}$/.test(n) ? n.toUpperCase() : countryCodeFromName(n);
      if (code) codes.push(code);
      else unknown.push(n);
    }
    if (unknown.length) return setStatus({ ok: false, text: `Couldn't recognise: ${unknown.join(", ")}. Use full country names, e.g. "Qatar, United Arab Emirates".` });
    const ok = await saveAlerts({ ...form, countries: [...new Set(codes)] });
    setStatus(ok ? { ok: true, text: mode === "demo" ? "Saved in this browser (DEMO)." : "Saved." } : { ok: false, text: "Couldn't save." });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Appearance" />
        <div className="flex items-center justify-between gap-4 p-5">
          <p className="text-sm text-slate-600">Theme</p>
          <ThemeToggle />
        </div>
      </Card>

      <Card>
        <CardHeader title="Job search automation" description="How and when new vacancies are collected" />
        <div className="space-y-3 p-5 text-sm text-slate-700">
          <p className="flex items-start gap-2">
            <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", dbConnected ? "bg-emerald-500" : "bg-amber-500")} aria-hidden />
            <span>
              {dbConnected ? (
                <>
                  <strong>Active.</strong> All connected sources are searched about once an hour while the app is in use, and once a day automatically (around 04:17 UTC, by Vercel&apos;s free scheduler).
                </>
              ) : (
                <>
                  <strong>Limited.</strong> Without the database, listings are fetched when someone opens the app (at most hourly).
                </>
              )}
              {lastSearched ? ` Last search: ${lastSearched}.` : ""}
            </span>
          </p>
          <p className="text-xs text-slate-500">
            Duplicate vacancies are always merged and expired ones always hidden. Sources ask us not to search more than hourly, so there&apos;s no faster option.{" "}
            <Link href="/sources" className="underline">
              See sources
            </Link>
          </p>
        </div>
      </Card>

      <Card>
        <div id="notifications" />
        <CardHeader title="Job alerts" description="Shown in the bell menu at the top of every page. Email alerts come once an email service is connected." />
        <div className="space-y-5 p-5">
          <Toggle label="Pause new-job alerts" description="Follow-up reminders keep working." checked={form.paused} onChange={(v) => setForm({ ...form, paused: v })} />
          <label className="block">
            <span className="flex items-center justify-between text-sm font-medium text-slate-800">
              Alert me about jobs scoring at least <span className="tabular-nums text-indigo-700 dark:text-indigo-400">{form.minScore}%</span>
            </span>
            <input type="range" min={50} max={100} step={5} value={form.minScore} onChange={(e) => setForm({ ...form, minScore: Number(e.target.value) })} className="mt-2 w-full accent-indigo-600" disabled={form.paused} />
            <span className="flex justify-between text-[11px] text-slate-400">
              <span>50 (more alerts)</span>
              <span>100 (fewer)</span>
            </span>
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-800">Only alert me about these countries</span>
            <input value={countriesText} onChange={(e) => setCountriesText(e.target.value)} className={cn(inputClass, "mt-1")} placeholder="Leave empty for any country, e.g. Qatar, United Arab Emirates" disabled={form.paused} />
          </label>
          <Toggle
            label="Skip jobs paying below my salary expectation"
            description="Only when the advert publishes a salary in the same currency as your expectation (set in Profile). Jobs without a salary are still shown."
            checked={form.excludeBelowSalary}
            onChange={(v) => setForm({ ...form, excludeBelowSalary: v })}
          />
          <Toggle label="Follow-up reminders" description="Remind me when a follow-up date in My Applications is due." checked={form.followUpReminders} onChange={(v) => setForm({ ...form, followUpReminders: v })} />
          <div className="flex items-center gap-3">
            <Button onClick={save}>Save alert settings</Button>
            {status && <span className={cn("text-xs", status.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-600")}>{status.text}</span>}
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Your data" />
        <div className="space-y-3 p-5 text-sm text-slate-700">
          {mode === "live" ? (
            <p>
              Download everything we hold about you, or permanently delete your account, CVs and applications, from{" "}
              <Link href="/profile#your-data" className="font-medium text-indigo-600 underline dark:text-indigo-400">
                Profile & Preferences
              </Link>
              .
            </p>
          ) : (
            <>
              <p>The DEMO workspace saves your changes in this browser only.</p>
              <Button variant="secondary" size="sm" onClick={() => confirm("Reset the DEMO workspace to its starting state?") && resetDemo()}>
                Reset DEMO workspace
              </Button>
            </>
          )}
        </div>
      </Card>
    </div>
  );
}

function Toggle({ label, description, checked, onChange }: { label: string; description?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="block text-sm font-medium text-slate-800">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-slate-500">{description}</span>}
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
        <span className="h-5 w-9 rounded-full bg-slate-300 transition-colors peer-checked:bg-indigo-600 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo-600" />
        <span className="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4" />
      </span>
    </label>
  );
}
