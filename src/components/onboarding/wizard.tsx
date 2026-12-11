"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, FileUp, Plus, Sparkles } from "lucide-react";
import { saveProfile, uploadCv, type FormState } from "@/app/profile/actions";
import { Badge, Button, buttonClass, Card, cn, DemoBadge, inputClass, Notice } from "@/components/ui";
import { INDUSTRIES, type IndustryKey } from "@/lib/matching/industries";
import type { ExtractedProfile } from "@/lib/onboarding/from-cv";
import { suggestTitles } from "@/lib/onboarding/titles";
import { CAREER_LEVELS, REMOTE_PREFERENCE_LABELS, type CareerLevel, type Profile, type RemotePreference } from "@/lib/profile/profile";
import type { WorkspaceMode } from "@/lib/workspace/types";

const STEPS = ["Your CV", "Check what we found", "What you're looking for", "Other roles to consider", "Start"] as const;
const CURRENCIES = ["QAR", "AED", "SAR", "KWD", "BHD", "OMR", "USD", "EUR", "GBP", "INR"];

type Draft = {
  fullName: string;
  headline: string;
  locationCity: string;
  locationCountry: string; // a country name, as typed
  yearsExperience: string;
  seniority: CareerLevel | "";
  skills: string[];
  education: string;
  certifications: string;
  summary: string;
  targetTitles: string[];
  preferredCountries: string;
  remotePreference: RemotePreference;
  industries: IndustryKey[];
  salaryExpectation: string;
  salaryCurrency: string;
  salaryPeriod: "month" | "year";
};

/** Profile values win when the user has already set them; otherwise we start from what the CV says. */
function initialDraft(p: Profile, x: ExtractedProfile, labels: { location: string; preferred: string[] }): Draft {
  const titles = p.targetTitles.length ? p.targetTitles : [...new Set(x.roles.map((r) => r.title))].slice(0, 3);
  return {
    fullName: p.fullName || x.fullName,
    headline: p.headline || x.headline,
    locationCity: p.locationCity || x.locationCity,
    locationCountry: labels.location,
    yearsExperience: String(p.yearsExperience ?? x.yearsExperience ?? ""),
    seniority: p.seniority ?? x.seniority ?? "",
    skills: p.skills.length ? p.skills : x.skills,
    education: (p.education.length ? p.education : x.education).join("\n"),
    certifications: (p.certifications.length ? p.certifications : x.certifications).join("\n"),
    summary: p.summary || x.summary,
    targetTitles: titles,
    preferredCountries: (labels.preferred.length ? labels.preferred : labels.location ? [labels.location] : []).join(", "),
    remotePreference: p.remotePreference,
    industries: p.industries.length ? p.industries : x.industries,
    salaryExpectation: p.salaryExpectation ? String(p.salaryExpectation) : "",
    salaryCurrency: p.salaryCurrency || "",
    salaryPeriod: p.salaryPeriod,
  };
}

function toForm(d: Draft): FormData {
  const f = new FormData();
  const set = (k: string, v: string) => f.set(k, v);
  set("fullName", d.fullName);
  set("headline", d.headline);
  set("locationCity", d.locationCity);
  set("locationCountry", d.locationCountry);
  set("yearsExperience", d.yearsExperience);
  set("seniority", d.seniority);
  set("skills", d.skills.join(", "));
  set("education", d.education);
  set("certifications", d.certifications);
  set("summary", d.summary);
  set("targetTitles", d.targetTitles.join("\n"));
  set("preferredCountries", d.preferredCountries);
  set("remotePreference", d.remotePreference);
  for (const i of d.industries) f.append("industries", i);
  set("salaryExpectation", d.salaryExpectation);
  set("salaryCurrency", d.salaryCurrency);
  set("salaryPeriod", d.salaryPeriod);
  return f;
}

function Field({ label, hint, error, children, from }: { label: string; hint?: string; error?: string; children: React.ReactNode; from?: string }) {
  return (
    <label className="block min-w-0">
      <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-700">
        {label}
        {from && <span className="text-[11px] font-normal text-slate-400">from your CV</span>}
      </span>
      <span className="mt-1 block">{children}</span>
      {error ? <span className="mt-1 block text-xs font-medium text-red-600">{error}</span> : hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function OnboardingWizard({
  mode,
  hasCv,
  extracted,
  profile,
  countryLabels,
}: {
  mode: WorkspaceMode;
  hasCv: boolean;
  extracted: ExtractedProfile;
  profile: Profile;
  countryLabels: { location: string; preferred: string[] };
}) {
  const router = useRouter();
  const demo = mode === "demo";
  const [step, setStep] = useState(hasCv ? 1 : 0);
  const [d, setD] = useState<Draft>(() => initialDraft(profile, extracted, countryLabels));
  const [saveState, setSaveState] = useState<FormState>({ status: "idle" });
  const [saving, setSaving] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [upload, uploadAction, uploading] = useActionState<FormState, FormData>(uploadCv, { status: "idle" });
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const errors = saveState.errors ?? {};

  const allSkills = useMemo(() => [...new Set([...extracted.skills, ...profile.skills])], [extracted.skills, profile.skills]);
  const suggestions = useMemo(
    () => suggestTitles({ skills: d.skills, seniority: d.seniority || null, existing: d.targetTitles }),
    [d.skills, d.seniority, d.targetTitles],
  );

  async function finish() {
    if (demo) {
      setStep(4);
      return;
    }
    setSaving(true);
    const r = await saveProfile({ status: "idle" }, toForm(d));
    setSaving(false);
    setSaveState(r);
    if (r.status === "saved") setStep(4);
    else {
      // Send the user back to the step that holds the first problem.
      const reviewFields = ["fullName", "headline", "locationCountry", "locationCity", "yearsExperience", "summary"];
      setStep(Object.keys(r.errors ?? {}).some((k) => reviewFields.includes(k)) ? 1 : 2);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Set up your job search</h1>
        {demo && <DemoBadge />}
      </div>
      <p className="mt-1 text-sm text-slate-500">About two minutes. We read your CV so you don&apos;t have to type it again. You check and correct everything before it&apos;s used.</p>

      <ol className="mt-5 flex gap-1.5" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s} className="flex-1" aria-current={i === step ? "step" : undefined}>
            <span className={cn("block h-1 rounded-full", i <= step ? "bg-indigo-600" : "bg-slate-200")} />
            <span className={cn("mt-1.5 hidden text-[11px] sm:block", i === step ? "font-medium text-slate-900" : "text-slate-400")}>{s}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-xs text-slate-500 sm:hidden">
        Step {step + 1} of {STEPS.length}: {STEPS[step]}
      </p>

      {demo && step < 4 && (
        <div className="mt-4">
          <Notice tone="info">This is the DEMO candidate&apos;s fictional CV. You can click through every step, but nothing is saved. Sign in to set up your own profile.</Notice>
        </div>
      )}
      {saveState.status === "error" && (
        <div className="mt-4">
          <Notice tone="bad">{saveState.message}</Notice>
        </div>
      )}

      <Card className="mt-5 p-5 sm:p-6">
        {step === 0 && (
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <FileUp className="h-4 w-4 text-indigo-600" /> Upload your master CV
            </h2>
            <p className="mt-1 text-sm text-slate-500">Your full, most complete CV. It&apos;s stored privately, never changed, and every tailored version starts from it.</p>
            <form action={uploadAction} className="mt-4 space-y-3">
              <input
                type="file"
                name="cv"
                required
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-700 hover:file:bg-indigo-100"
              />
              <label className="flex items-start gap-2 text-sm text-slate-600">
                <input type="checkbox" name="ownCv" value="yes" required className="mt-0.5 h-4 w-4 rounded border-slate-300" />
                <span>This is my own CV. Store it privately; only I can see it.</span>
              </label>
              {upload.status === "error" && <p className="text-sm font-medium text-red-600">{upload.message}</p>}
              {upload.status === "saved" && <p className="text-sm text-emerald-700">{upload.message?.replace(" Check the skills we found below.", "")} Reading it now…</p>}
              <Button type="submit" disabled={uploading}>
                {uploading ? "Uploading and reading…" : "Upload and continue"}
              </Button>
              <p className="text-xs text-slate-500">PDF or Word (.docx), up to 4 MB.</p>
            </form>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <Sparkles className="h-4 w-4 text-indigo-600" /> Here&apos;s what we read from your CV
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Found with simple, transparent rules (not AI yet), so please check each item. Correct anything that&apos;s wrong; leave blank anything you don&apos;t want to use.
              </p>
            </div>

            {extracted.roles.length > 0 && (
              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Roles found</p>
                <ul className="mt-2 space-y-1 text-sm text-slate-700">
                  {extracted.roles.map((r) => (
                    <li key={r.line}>
                      <span className="font-medium">{r.title}</span>
                      {r.employer && <span className="text-slate-500"> · {r.employer}</span>}
                      <span className="text-slate-400"> · {r.start}–{r.end ?? "present"}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" from={extracted.evidence.fullName && d.fullName === extracted.fullName ? "cv" : undefined} error={errors.fullName}>
                <input value={d.fullName} onChange={(e) => set("fullName", e.target.value)} className={inputClass} maxLength={200} autoComplete="name" />
              </Field>
              <Field label="Headline" from={extracted.evidence.headline && d.headline === extracted.headline ? "cv" : undefined} error={errors.headline}>
                <input value={d.headline} onChange={(e) => set("headline", e.target.value)} className={inputClass} maxLength={200} />
              </Field>
              <Field label="City" from={extracted.locationCity && d.locationCity === extracted.locationCity ? "cv" : undefined} error={errors.locationCity}>
                <input value={d.locationCity} onChange={(e) => set("locationCity", e.target.value)} className={inputClass} maxLength={100} />
              </Field>
              <Field label="Country you live in" from={extracted.evidence.location ? "cv" : undefined} error={errors.locationCountry}>
                <input value={d.locationCountry} onChange={(e) => set("locationCountry", e.target.value)} className={inputClass} placeholder="Qatar" />
              </Field>
              <Field label="Years of experience" hint={extracted.evidence.yearsExperience ? `Based on ${extracted.evidence.yearsExperience}` : "We couldn't work this out from your CV."} error={errors.yearsExperience}>
                <input value={d.yearsExperience} onChange={(e) => set("yearsExperience", e.target.value)} className={inputClass} inputMode="decimal" />
              </Field>
              <Field label="Career level" hint={extracted.evidence.seniority ? `Based on ${extracted.evidence.seniority}` : undefined}>
                <select value={d.seniority} onChange={(e) => set("seniority", e.target.value as CareerLevel | "")} className={inputClass}>
                  <option value="">Not sure</option>
                  {Object.entries(CAREER_LEVELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <div>
              <p className="text-sm font-medium text-slate-700">
                Skills found in your CV <span className="font-normal text-slate-400">({d.skills.length} selected)</span>
              </p>
              <p className="mt-0.5 text-xs text-slate-500">Untick any you wouldn&apos;t want an employer to ask you about.</p>
              {allSkills.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">We didn&apos;t recognise specific skills. You can add them later in your Profile.</p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {allSkills.map((s) => {
                    const on = d.skills.includes(s);
                    return (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={on}
                        onClick={() => set("skills", on ? d.skills.filter((x) => x !== s) : [...d.skills, s])}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs",
                          on ? "border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-200" : "border-slate-200 text-slate-500 line-through",
                        )}
                      >
                        {on && <Check className="h-3 w-3" />} {s}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <details className="group rounded-lg border border-slate-200 p-4">
              <summary className="cursor-pointer text-sm font-medium text-slate-700">Education, certifications and summary</summary>
              <div className="mt-4 grid gap-4">
                <Field label="Education" hint="One per line">
                  <textarea value={d.education} onChange={(e) => set("education", e.target.value)} rows={2} className={inputClass} />
                </Field>
                <Field label="Certifications" hint="One per line. Only list ones you hold.">
                  <textarea value={d.certifications} onChange={(e) => set("certifications", e.target.value)} rows={2} className={inputClass} />
                </Field>
                <Field label="Summary" error={errors.summary}>
                  <textarea value={d.summary} onChange={(e) => set("summary", e.target.value)} rows={3} className={inputClass} />
                </Field>
              </div>
            </details>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">What are you looking for?</h2>
              <p className="mt-1 text-sm text-slate-500">We&apos;ve filled in what we could. Everything here is optional and can be changed later.</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-700">Job titles to search for</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {d.targetTitles.map((t) => (
                  <span key={t} className="inline-flex items-center gap-1 rounded-full bg-slate-100 py-1 pl-2.5 pr-1 text-xs text-slate-800">
                    {t}
                    <button type="button" onClick={() => set("targetTitles", d.targetTitles.filter((x) => x !== t))} aria-label={`Remove ${t}`} className="rounded-full px-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700">
                      ✕
                    </button>
                  </span>
                ))}
                {d.targetTitles.length === 0 && <span className="text-xs text-slate-400">None yet</span>}
              </div>
              <form
                className="mt-2 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const t = newTitle.trim().replace(/[,;]/g, " ");
                  if (t && !d.targetTitles.some((x) => x.toLowerCase() === t.toLowerCase())) set("targetTitles", [...d.targetTitles, t].slice(0, 20));
                  setNewTitle("");
                }}
              >
                <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} className={inputClass} placeholder="Add a job title" maxLength={120} aria-label="Add a job title" />
                <Button type="submit" variant="secondary" disabled={!newTitle.trim()}>
                  Add
                </Button>
              </form>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Preferred countries" hint="Comma-separated, e.g. Qatar, United Arab Emirates" error={errors.preferredCountries}>
                <input value={d.preferredCountries} onChange={(e) => set("preferredCountries", e.target.value)} className={inputClass} />
              </Field>
              <Field label="Work arrangement">
                <select value={d.remotePreference} onChange={(e) => set("remotePreference", e.target.value as RemotePreference)} className={inputClass}>
                  {Object.entries(REMOTE_PREFERENCE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-700">Industries</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(Object.keys(INDUSTRIES) as IndustryKey[]).map((k) => {
                  const on = d.industries.includes(k);
                  return (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={on}
                      onClick={() => set("industries", on ? d.industries.filter((x) => x !== k) : [...d.industries, k].slice(0, 10))}
                      className={cn("rounded-full border px-2.5 py-1 text-xs", on ? "border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-200" : "border-slate-200 text-slate-600 hover:bg-slate-50")}
                    >
                      {INDUSTRIES[k]}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-700">Minimum salary <span className="font-normal text-slate-400">(optional, used to flag lower-paid jobs)</span></p>
              <div className="mt-1 grid grid-cols-[1fr_100px_120px] gap-2">
                <input value={d.salaryExpectation} onChange={(e) => set("salaryExpectation", e.target.value)} className={inputClass} inputMode="numeric" placeholder="e.g. 25000" aria-label="Salary amount" />
                <select value={d.salaryCurrency} onChange={(e) => set("salaryCurrency", e.target.value)} className={inputClass} aria-label="Currency">
                  <option value="">—</option>
                  {CURRENCIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <select value={d.salaryPeriod} onChange={(e) => set("salaryPeriod", e.target.value as "month" | "year")} className={inputClass} aria-label="Per">
                  <option value="month">per month</option>
                  <option value="year">per year</option>
                </select>
              </div>
              {(errors.salaryExpectation || errors.salaryCurrency) && <p className="mt-1 text-xs font-medium text-red-600">{errors.salaryExpectation ?? errors.salaryCurrency}</p>}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Other roles that use your skills</h2>
              <p className="mt-1 text-sm text-slate-500">
                Searching a few related titles finds jobs you&apos;d otherwise miss. These are search ideas based on your skills, not a judgement of your eligibility.
              </p>
            </div>
            {suggestions.length === 0 ? (
              <p className="text-sm text-slate-500">We don&apos;t have confident suggestions for your skills yet. You can add titles yourself on the previous step.</p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {suggestions.map((s) => (
                  <li key={s.title} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900">{s.title}</p>
                      <p className="text-xs text-slate-500">Because you have {s.basedOn.join(", ")}</p>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => set("targetTitles", [...d.targetTitles, s.title].slice(0, 20))}>
                      <Plus className="h-3.5 w-3.5" /> Add
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-slate-500">
              Searching for: {d.targetTitles.length ? d.targetTitles.join(" · ") : <em>no titles yet</em>}
            </p>
          </div>
        )}

        {step === 4 && (
          <div className="py-4 text-center">
            <div className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-emerald-50 text-emerald-600">
              <Check className="h-5 w-5" />
            </div>
            <h2 className="mt-3 text-base font-semibold text-slate-900">{demo ? "That's the setup (DEMO, nothing was saved)" : "You're set up"}</h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
              Every job is now scored against your profile. We search the connected job sources automatically and show you the strongest matches first.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Link href="/jobs" className={buttonClass("primary")}>
                See my best matches <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/" className={buttonClass("secondary")}>
                Go to Home
              </Link>
              {demo && (
                <Link href="/login" className={buttonClass("ghost")}>
                  Sign in to save
                </Link>
              )}
            </div>
          </div>
        )}
      </Card>

      {step > 0 && step < 4 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <Button variant="ghost" onClick={() => setStep(step - 1)}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <div className="flex gap-2">
            {step >= 2 && (
              <Button variant="ghost" onClick={finish} disabled={saving}>
                Skip for now
              </Button>
            )}
            {step < 3 ? (
              <Button onClick={() => setStep(step + 1)}>
                Continue <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={finish} disabled={saving}>
                {saving ? "Saving…" : demo ? "Finish" : "Save and start my search"}
              </Button>
            )}
          </div>
        </div>
      )}
      {step === 0 && hasCv && (
        <div className="mt-4 text-right">
          <Button variant="ghost" onClick={() => setStep(1)}>
            Use my current CV <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      )}
      {step === 1 && <p className="mt-3 text-xs text-slate-400"><Badge>Tip</Badge> Uploaded the wrong file? Go back and upload another; the latest one is used.</p>}
      {step === 0 && !hasCv && !demo && (
        <p className="mt-4 text-center text-xs text-slate-500">
          No CV to hand?{" "}
          <button className="underline" onClick={() => { router.push("/jobs"); }}>
            Browse jobs first
          </button>
        </p>
      )}
    </div>
  );
}
