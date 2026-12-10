"use client";

import { useActionState, useRef, useEffect } from "react";
import { CAREER_LEVELS, REMOTE_PREFERENCE_LABELS, type Profile } from "@/lib/profile/profile";
import { INDUSTRIES } from "@/lib/matching/industries";
import { deleteAccount, saveProfile, uploadCv, type FormState } from "./actions";

const input =
  "mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500";
const button =
  "rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-60";

function Message({ state }: { state: FormState }) {
  if (state.status === "idle" || !state.message) return null;
  const ok = state.status === "saved";
  return (
    <p
      role={ok ? "status" : "alert"}
      className={`rounded-lg p-3 text-sm ring-1 ${ok ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-red-50 text-red-700 ring-red-200"}`}
    >
      {state.message}
    </p>
  );
}

export function CvUploadForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(uploadCv, { status: "idle" });
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.status === "saved") formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="space-y-3">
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
      <Message state={state} />
      <button type="submit" disabled={pending} className={button}>
        {pending ? "Uploading and reading…" : "Upload CV"}
      </button>
      <p className="text-xs text-slate-500">PDF or Word (.docx), up to 4 MB. Your original file is never changed.</p>
    </form>
  );
}

function Field({
  label,
  name,
  hint,
  error,
  children,
}: {
  label: string;
  name: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={name} className="block text-sm font-medium text-slate-700">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && (
        <p className="mt-1 text-xs font-medium text-red-600" id={`${name}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

export function ProfileForm({ profile, countryLabel, preferredLabels }: { profile: Profile; countryLabel: string; preferredLabels: string[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveProfile, { status: "idle" });
  const e = state.errors ?? {};
  // After a failed save, show exactly what the user typed rather than the stored values.
  const v = (name: string, stored: string) => state.values?.[name] ?? stored;

  return (
    <form action={action} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Full name" name="fullName" error={e.fullName}>
          <input id="fullName" name="fullName" defaultValue={v("fullName", profile.fullName)} maxLength={200} className={input} autoComplete="name" />
        </Field>
        <Field label="Headline" name="headline" hint="e.g. “Internal Audit Manager | IFRS | 8 years in banking”" error={e.headline}>
          <input id="headline" name="headline" defaultValue={v("headline", profile.headline)} maxLength={200} className={input} />
        </Field>
        <Field label="Country you live in" name="locationCountry" error={e.locationCountry}>
          <input id="locationCountry" name="locationCountry" defaultValue={v("locationCountry", countryLabel)} className={input} placeholder="Qatar" />
        </Field>
        <Field label="City" name="locationCity" error={e.locationCity}>
          <input id="locationCity" name="locationCity" defaultValue={v("locationCity", profile.locationCity)} maxLength={100} className={input} placeholder="Doha" />
        </Field>
        <Field label="Years of professional experience" name="yearsExperience" error={e.yearsExperience}>
          <input
            id="yearsExperience"
            name="yearsExperience"
            inputMode="decimal"
            defaultValue={v("yearsExperience", profile.yearsExperience === null ? "" : String(profile.yearsExperience))}
            className={input}
            placeholder="7"
          />
        </Field>
        <Field label="Work arrangement" name="remotePreference">
          <select id="remotePreference" name="remotePreference" defaultValue={v("remotePreference", profile.remotePreference)} className={input}>
            {Object.entries(REMOTE_PREFERENCE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Career level" name="seniority" hint="The level you work at now or are aiming for.">
          <select id="seniority" name="seniority" defaultValue={v("seniority", profile.seniority ?? "")} className={input}>
            <option value="">Not set</option>
            {Object.entries(CAREER_LEVELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Salary expectation" name="salaryExpectation" hint="Used to flag jobs that pay less. Never shared." error={e.salaryExpectation ?? e.salaryCurrency}>
          <div className="flex gap-2">
            <input id="salaryExpectation" name="salaryExpectation" inputMode="numeric" defaultValue={v("salaryExpectation", profile.salaryExpectation ? String(profile.salaryExpectation) : "")} className={input} placeholder="25000" />
            <select name="salaryCurrency" aria-label="Currency" defaultValue={v("salaryCurrency", profile.salaryCurrency)} className={`${input} w-24`}>
              <option value="">–</option>
              {["QAR", "AED", "SAR", "KWD", "BHD", "OMR", "USD", "EUR", "GBP", "INR", "PKR", "EGP", "SGD", "AUD", "CAD"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select name="salaryPeriod" aria-label="Per" defaultValue={v("salaryPeriod", profile.salaryPeriod)} className={`${input} w-28`}>
              <option value="month">/ month</option>
              <option value="year">/ year</option>
            </select>
          </div>
        </Field>
      </div>

      <fieldset>
        <legend className="block text-sm font-medium text-slate-700">Industries you have worked in</legend>
        <p className="text-xs text-slate-500">Helps compare you with jobs in the same industry. Up to 10.</p>
        <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {Object.entries(INDUSTRIES).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" name="industries" value={key} defaultChecked={profile.industries.includes(key as never)} className="h-4 w-4 rounded border-slate-300" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <Field label="Job titles you are looking for" name="targetTitles" hint="One per line or separated by commas." error={e.targetTitles}>
        <textarea id="targetTitles" name="targetTitles" rows={2} defaultValue={v("targetTitles", profile.targetTitles.join("\n"))} className={input} />
      </Field>
      <Field
        label="Countries you'd like to work in"
        name="preferredCountries"
        hint="e.g. Qatar, United Arab Emirates, Saudi Arabia. Leave empty for anywhere."
        error={e.preferredCountries}
      >
        <textarea id="preferredCountries" name="preferredCountries" rows={2} defaultValue={v("preferredCountries", preferredLabels.join(", "))} className={input} />
      </Field>
      <Field label="Skills" name="skills" hint="Only skills you genuinely have. One per line or separated by commas." error={e.skills}>
        <textarea id="skills" name="skills" rows={4} defaultValue={v("skills", profile.skills.join(", "))} className={input} />
      </Field>
      <Field label="Short professional summary" name="summary" error={e.summary}>
        <textarea id="summary" name="summary" rows={4} maxLength={5000} defaultValue={v("summary", profile.summary)} className={input} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Education" name="education" hint="One qualification per line, e.g. “BSc Accounting, Qatar University, 2015”.">
          <textarea id="education" name="education" rows={3} defaultValue={v("education", profile.education.join("\n"))} className={input} />
        </Field>
        <Field label="Certifications" name="certifications" hint="Only ones you hold. One per line, e.g. “CIA”, “ACCA”.">
          <textarea id="certifications" name="certifications" rows={3} defaultValue={v("certifications", profile.certifications.join("\n"))} className={input} />
        </Field>
      </div>
      <Message state={state} />
      <button type="submit" disabled={pending} className={button}>
        {pending ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(deleteAccount, { status: "idle" });
  return (
    <form action={action} className="space-y-3">
      <label htmlFor="confirm" className="block text-sm text-slate-700">
        This permanently deletes your account, profile, every CV file and your activity history. It cannot be undone.
        Type <strong>DELETE</strong> to confirm.
      </label>
      <input id="confirm" name="confirm" autoComplete="off" className={`${input} max-w-xs`} />
      <Message state={state} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-red-500 disabled:opacity-60"
      >
        {pending ? "Deleting…" : "Delete my account and all data"}
      </button>
    </form>
  );
}
