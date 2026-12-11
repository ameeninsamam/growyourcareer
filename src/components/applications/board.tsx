"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type DragEvent, type FormEvent } from "react";
import { CalendarClock, Copy, ExternalLink, Mail, Plus, Trash2, X } from "lucide-react";
import { useWorkspace } from "@/components/workspace/provider";
import { Badge, Button, buttonClass, Card, cn, DemoBadge, inputClass, ScorePill } from "@/components/ui";
import { STAGES, STAGE_LABELS, SUBMITTED_STAGES, type Application, type ApplicationPatch, type JobSnapshot, type Stage } from "@/lib/workspace/types";
import { followUpDraft } from "./followup";

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export function ApplicationsBoard({ today, senderName, initialOpenId = null }: { today: string; senderName: string; initialOpenId?: string | null }) {
  const { applications, updateApp, mode } = useWorkspace();
  const [openId, setOpenId] = useState<string | null>(initialOpenId);
  const [adding, setAdding] = useState(false);
  const [dragOver, setDragOver] = useState<Stage | null>(null);
  const open = applications.find((a) => a.id === openId) ?? null;

  const submitted = applications.filter((a) => SUBMITTED_STAGES.includes(a.stage));
  const responded = submitted.filter((a) => a.stage !== "applied" && !(a.stage === "rejected" && !a.history.some((h) => ["assessment", "interview", "offer"].includes(h.stage))));
  const reachedInterview = applications.filter((a) => a.history.some((h) => h.stage === "interview")).length;
  const offers = applications.filter((a) => a.stage === "offer").length;

  function onDrop(e: DragEvent, stage: Stage) {
    e.preventDefault();
    setDragOver(null);
    const id = e.dataTransfer.getData("text/plain");
    const app = applications.find((a) => a.id === id);
    if (app && app.stage !== stage) updateApp(id, { stage });
  }

  return (
    <>
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="In tracker" value={applications.length} />
        <Metric label="Applications submitted" value={submitted.length} />
        <Metric
          label="Response rate"
          value={submitted.length ? `${Math.round((responded.length / submitted.length) * 100)}%` : "–"}
          hint={submitted.length ? `${responded.length} of ${submitted.length} moved past "Applied"` : "Apply to a few roles first"}
        />
        <Metric label="Interviews / offers" value={`${reachedInterview} / ${offers}`} />
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          Each card shows its next step. Drag cards or use the stage menu to record progress; follow-up reminders are set for you.
        </p>
        <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>
          <Plus className="h-3.5 w-3.5" /> Add a job manually
        </Button>
      </div>

      <div className="relative -mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6">
        <div className="flex min-w-max gap-3">
          {STAGES.map((stage) => {
            const cards = applications.filter((a) => a.stage === stage);
            return (
              <section
                key={stage}
                aria-label={STAGE_LABELS[stage]}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(stage);
                }}
                onDragLeave={() => setDragOver((s) => (s === stage ? null : s))}
                onDrop={(e) => onDrop(e, stage)}
                className={cn("flex w-64 shrink-0 flex-col rounded-xl border bg-slate-100/50 transition-colors", dragOver === stage ? "border-indigo-400 bg-indigo-50/60" : "border-slate-200")}
              >
                <header className="flex items-center justify-between px-3 py-2.5">
                  <h2 className="text-xs font-semibold text-slate-700">{STAGE_LABELS[stage]}</h2>
                  <span className="rounded-full bg-slate-200/70 px-1.5 text-[11px] tabular-nums text-slate-600">{cards.length}</span>
                </header>
                <ul className="flex min-h-24 flex-1 flex-col gap-2 px-2 pb-2">
                  {cards.map((a) => (
                    <li key={a.id}>
                      <AppCard app={a} today={today} onOpen={() => setOpenId(a.id)} onStage={(s) => updateApp(a.id, { stage: s })} />
                    </li>
                  ))}
                  {cards.length === 0 && <li className="rounded-lg border border-dashed border-slate-200 px-3 py-6 text-center text-[11px] text-slate-400">Drop here</li>}
                </ul>
              </section>
            );
          })}
        </div>
      </div>

      {applications.length === 0 && (
        <p className="mt-2 text-sm text-slate-500">
          Nothing here yet. Open a job in{" "}
          <Link href="/jobs" className="text-indigo-600 underline dark:text-indigo-400">
            Discover
          </Link>{" "}
          and press <strong>Prepare my application</strong>; it appears here automatically. You can also add a job manually.
        </p>
      )}
      {open && <Drawer key={open.id} app={open} today={today} senderName={senderName} onClose={() => setOpenId(null)} />}
      {adding && <AddManual demo={mode === "demo"} onClose={() => setAdding(false)} onAdded={(id) => setOpenId(id)} />}
    </>
  );
}

function Metric({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <Card className="p-3.5">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">{value}</p>
      {hint && <p className="mt-0.5 truncate text-[11px] text-slate-400">{hint}</p>}
    </Card>
  );
}

function AppCard({ app, today, onOpen, onStage }: { app: Application; today: string; onOpen: () => void; onStage: (s: Stage) => void }) {
  const due = app.followUpOn && app.followUpOn <= today && !["offer", "rejected"].includes(app.stage);
  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", app.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      className="cursor-grab rounded-lg border border-slate-200 bg-surface p-3 shadow-[0_1px_2px_rgba(15,23,42,0.05)] hover:border-slate-300 active:cursor-grabbing"
    >
      <button onClick={onOpen} className="block w-full text-left">
        <span className="flex items-start justify-between gap-2">
          <span className="min-w-0">
            <span className="line-clamp-2 text-[13px] font-medium leading-snug text-slate-900">{app.job.title}</span>
            <span className="mt-0.5 block truncate text-xs text-slate-500">{app.job.company}</span>
          </span>
          {app.job.score !== undefined && app.job.band && <ScorePill score={app.job.score} band={app.job.band} size="sm" />}
        </span>
        <span className="mt-2 flex flex-wrap gap-1">
          {(app.isDemo || app.job.isDemo) && <DemoBadge />}
          {app.job.manual && <Badge>Added manually</Badge>}
          {due && (
            <Badge tone="warn">
              <CalendarClock className="h-3 w-3" /> Follow up due
            </Badge>
          )}
          {app.resumeVersionId && <Badge tone="good">CV attached</Badge>}
          {app.followUpOn && !due && !["offer", "rejected"].includes(app.stage) && <Badge>Follow up {app.followUpOn.slice(5).split("-").reverse().join("/")}</Badge>}
        </span>
      </button>
      <NextStep app={app} onStage={onStage} />
      <label className="mt-2 block">
        <span className="sr-only">Move {app.job.title} to stage</span>
        <select value={app.stage} onChange={(e) => onStage(e.target.value as Stage)} className="w-full rounded-md border border-slate-200 bg-surface px-2 py-1 text-[11px] text-slate-600">
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {STAGE_LABELS[s]}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

/** The one obvious next step for each stage. */
function NextStep({ app, onStage }: { app: Application; onStage: (s: Stage) => void }) {
  const prepare = `/prepare/${encodeURIComponent(app.jobId)}`;
  const link = (label: string) => (
    <Link href={prepare} className={buttonClass("primary", "sm", "mt-2 w-full")}>
      {label}
    </Link>
  );
  const move = (to: Stage, label: string) => (
    <Button size="sm" variant="secondary" className="mt-2 w-full" onClick={() => onStage(to)}>
      {label}
    </Button>
  );
  switch (app.stage) {
    case "interested":
    case "shortlisted":
      return link("Prepare application");
    case "cv_tailored":
      return link("Review & approve");
    case "ready":
      return link("Review & submit");
    case "applied":
    case "assessment":
      return move("interview", "Invited to interview");
    case "interview":
      return move("offer", "Received an offer");
    default:
      return null;
  }
}

function Drawer({ app, today, senderName, onClose }: { app: Application; today: string; senderName: string; onClose: () => void }) {
  const { updateApp, removeApp, resumeVersions } = useWorkspace();
  const [form, setForm] = useState({
    appliedOn: app.appliedOn ?? "",
    contactName: app.contactName,
    contactEmail: app.contactEmail,
    followUpOn: app.followUpOn ?? "",
    notes: app.notes,
    coverLetter: app.coverLetter,
    resumeVersionId: app.resumeVersionId ?? "",
  });
  const [saved, setSaved] = useState(false);
  const [draftOpen, setDraftOpen] = useState(false);
  const versions = useMemo(() => resumeVersions.filter((v) => !v.jobId || v.jobId === app.jobId || v.id === app.resumeVersionId), [resumeVersions, app]);
  const draft = followUpDraft({ ...app, contactName: form.contactName, appliedOn: form.appliedOn || null }, senderName);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function save(e: FormEvent) {
    e.preventDefault();
    const patch: ApplicationPatch = {
      appliedOn: form.appliedOn || null,
      contactName: form.contactName,
      contactEmail: form.contactEmail,
      followUpOn: form.followUpOn || null,
      notes: form.notes,
      coverLetter: form.coverLetter,
      resumeVersionId: form.resumeVersionId || null,
    };
    updateApp(app.id, patch);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const attached = versions.find((v) => v.id === form.resumeVersionId);

  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label={`${app.job.title} details`}>
      <button className="absolute inset-0 bg-slate-900/30" aria-label="Close" onClick={onClose} />
      <div className="relative flex h-full w-full max-w-lg flex-col overflow-y-auto bg-surface shadow-xl">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-slate-200 bg-surface px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900">{app.job.title}</h2>
            <p className="text-sm text-slate-500">
              {app.job.company} · {app.job.place}
            </p>
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-slate-500 hover:bg-slate-100" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={save} className="space-y-5 px-5 py-5">
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs text-slate-500" htmlFor="stage">
              Stage
            </label>
            <select id="stage" value={app.stage} onChange={(e) => updateApp(app.id, { stage: e.target.value as Stage })} className={cn(inputClass, "w-auto py-1.5")}>
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {STAGE_LABELS[s]}
                </option>
              ))}
            </select>
            {app.job.score !== undefined && <Badge tone="accent">{app.job.score}% estimated match</Badge>}
          </div>

          <section className="rounded-lg bg-slate-50 p-3 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Job</p>
            <p className="mt-1 text-slate-700">
              {app.job.salaryText ?? "Salary not disclosed"} · via {app.job.sourceName}
            </p>
            <div className="mt-2 flex flex-wrap gap-3 text-xs">
              {!app.job.manual && !app.job.isDemo && (
                <Link href={`/jobs/${encodeURIComponent(app.jobId)}`} className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                  Job description & match →
                </Link>
              )}
              {app.job.isDemo && (
                <Link href={`/jobs/${encodeURIComponent(app.jobId)}`} className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                  DEMO job description →
                </Link>
              )}
              {app.job.applyUrl && (
                <a href={app.job.applyUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                  Original advert <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            {app.job.description && <p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-line text-xs text-slate-600">{app.job.description}</p>}
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Date applied">
              <input type="date" value={form.appliedOn} onChange={set("appliedOn")} className={inputClass} />
            </Field>
            <Field label="Follow-up date">
              <input type="date" value={form.followUpOn} onChange={set("followUpOn")} className={inputClass} min={app.appliedOn ?? undefined} />
            </Field>
            <Field label="Contact person">
              <input value={form.contactName} onChange={set("contactName")} className={inputClass} maxLength={200} placeholder="e.g. recruiter's name" />
            </Field>
            <Field label="Contact email">
              <input type="email" value={form.contactEmail} onChange={set("contactEmail")} className={inputClass} maxLength={254} />
            </Field>
          </div>

          <Field label="CV version sent">
            <select value={form.resumeVersionId} onChange={set("resumeVersionId")} className={inputClass}>
              <option value="">None chosen</option>
              {versions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.title} ({v.status === "approved" ? "approved" : "draft"})
                </option>
              ))}
            </select>
            <span className="mt-1 block text-[11px] text-slate-500">
              <Link href={`/prepare/${encodeURIComponent(app.jobId)}`} className="text-indigo-600 hover:underline dark:text-indigo-400">
                {app.resumeVersionId ? "Review the CV and cover letter for this job" : "Prepare a tailored CV and cover letter"}
              </Link>
            </span>
          </Field>

          <Field label="Cover letter">
            <textarea value={form.coverLetter} onChange={set("coverLetter")} rows={5} className={inputClass} maxLength={20000} />
            {attached?.coverLetter && attached.coverLetter !== form.coverLetter && (
              <button type="button" onClick={() => setForm((f) => ({ ...f, coverLetter: attached.coverLetter }))} className="mt-1 text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                Use the cover letter from “{attached.title}”
              </button>
            )}
          </Field>

          <Field label="Interview notes">
            <textarea value={form.notes} onChange={set("notes")} rows={4} className={inputClass} maxLength={20000} placeholder="Who you met, questions asked, next steps…" />
          </Field>

          <div className="flex items-center gap-3">
            <Button type="submit">Save details</Button>
            {saved && <span className="text-xs text-emerald-700 dark:text-emerald-400">Saved</span>}
          </div>
        </form>

        <section className="border-t border-slate-100 px-5 py-5">
          <button onClick={() => setDraftOpen((o) => !o)} className={buttonClass("secondary", "sm")}>
            <Mail className="h-3.5 w-3.5" /> {draftOpen ? "Hide" : "Draft a"} follow-up email
          </button>
          {draftOpen && (
            <div className="mt-3 space-y-2">
              <p className="text-[11px] text-slate-500">
                A draft for you to edit and send yourself. Nothing is sent automatically.{form.followUpOn && form.followUpOn > today ? ` Your follow-up date is ${fmtDate(form.followUpOn)}.` : ""}
              </p>
              <p className="text-xs font-medium text-slate-700">Subject: {draft.subject}</p>
              <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 font-sans text-xs text-slate-700">{draft.body}</pre>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => navigator.clipboard.writeText(`Subject: ${draft.subject}\n\n${draft.body}`)} className={buttonClass("ghost", "sm")}>
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
                {form.contactEmail && (
                  <a href={`mailto:${encodeURIComponent(form.contactEmail)}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`} className={buttonClass("ghost", "sm")}>
                    <Mail className="h-3.5 w-3.5" /> Open in my email app
                  </a>
                )}
              </div>
            </div>
          )}
        </section>

        <section className="border-t border-slate-100 px-5 py-5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Status history</h3>
          <ol className="mt-2 space-y-1.5 text-sm">
            {[...app.history].reverse().map((h, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span className="text-slate-700">{STAGE_LABELS[h.stage]}</span>
                <span className="text-xs text-slate-400">{fmtDate(h.at)}</span>
              </li>
            ))}
          </ol>
        </section>

        <div className="mt-auto border-t border-slate-100 px-5 py-4">
          <button
            onClick={() => {
              if (confirm(`Remove "${app.job.title}" from your tracker? Notes and history for it will be deleted.`)) {
                removeApp(app.id);
                onClose();
              }
            }}
            className="inline-flex items-center gap-1.5 text-xs text-red-600 hover:underline"
          >
            <Trash2 className="h-3.5 w-3.5" /> Remove from tracker
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      {children}
    </label>
  );
}

function AddManual({ demo, onClose, onAdded }: { demo: boolean; onClose: () => void; onAdded: (id: string) => void }) {
  const { addApplication } = useWorkspace();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "").trim();
    const url = get("url");
    if (!get("title") || !get("company")) return setError("Please enter the job title and company.");
    if (url && !/^https?:\/\//i.test(url)) return setError("The link should start with https://");
    setBusy(true);
    const job: JobSnapshot = {
      id: `manual:${crypto.randomUUID()}`,
      title: get("title").slice(0, 300),
      company: get("company").slice(0, 300),
      place: get("place").slice(0, 300) || "Location not given",
      remoteType: "unspecified",
      sourceName: url ? new URL(url).hostname.replace(/^www\./, "") : "Added manually",
      applyUrl: url,
      postedAt: new Date().toISOString(),
      description: get("description").slice(0, 20000) || undefined,
      manual: true,
      isDemo: demo || undefined,
    };
    const app = await addApplication(job, "interested");
    setBusy(false);
    if (app) {
      onClose();
      onAdded(app.id);
    }
  }
  return (
    <div className="fixed inset-0 z-40 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label="Add a job manually">
      <button className="absolute inset-0 bg-slate-900/30" aria-label="Close" onClick={onClose} />
      <form onSubmit={submit} className="relative w-full max-w-md space-y-4 rounded-xl bg-surface p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Add a job manually</h2>
          <button type="button" onClick={onClose} className="rounded-md p-1 text-slate-500 hover:bg-slate-100" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="text-xs text-slate-500">For a vacancy you found elsewhere, for example on LinkedIn or a company website.</p>
        <Field label="Job title *">
          <input name="title" required maxLength={300} className={inputClass} />
        </Field>
        <Field label="Company *">
          <input name="company" required maxLength={300} className={inputClass} />
        </Field>
        <Field label="Location">
          <input name="place" maxLength={300} className={inputClass} placeholder="e.g. Doha, Qatar" />
        </Field>
        <Field label="Link to the advert">
          <input name="url" type="url" maxLength={2000} className={inputClass} placeholder="https://" />
        </Field>
        <Field label="Job description (paste it here)">
          <textarea name="description" rows={5} maxLength={20000} className={inputClass} />
        </Field>
        {error && <p className="text-xs text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Adding…" : "Add to tracker"}
          </Button>
        </div>
      </form>
    </div>
  );
}
