"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Check, CheckCircle2, Copy, Download, FileText, Pencil, RotateCcw, Trash2, X, AlertTriangle, Plus, CopyPlus } from "lucide-react";
import { prepareTailoring } from "@/app/actions/tailor";
import { useWorkspace } from "@/components/workspace/provider";
import { Badge, Button, buttonClass, Card, CardHeader, cn, DemoBadge, EmptyState, inputClass } from "@/components/ui";
import { atsReport } from "@/lib/resume/ats";
import { factCheck } from "@/lib/resume/fact-check";
import { downloadDocx, downloadPdf } from "@/lib/resume/export";
import { composeCv, userAddition, type KeywordStatus } from "@/lib/resume/tailor";
import type { ResumeChange, ResumeVersion } from "@/lib/workspace/types";

type JobOption = { id: string; label: string };
export type Tab = "changes" | "compare" | "keywords" | "ats" | "facts" | "cover";
const TABS: Record<Tab, string> = { changes: "Review changes", compare: "Side by side", keywords: "Missing keywords", ats: "ATS checklist", facts: "Fact check", cover: "Cover letter" };

const fmt = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function ResumeStudio({
  masterCv,
  hasCv,
  jobOptions,
  initialJobId,
  initialTab,
}: {
  masterCv: string;
  hasCv: boolean;
  jobOptions: JobOption[];
  initialJobId: string;
  initialTab: Tab;
}) {
  const { resumeVersions, applications, saveVersion, removeVersion, mode } = useWorkspace();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [jobChoice, setJobChoice] = useState(initialJobId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [keywords, setKeywords] = useState<Record<string, KeywordStatus[]>>({});
  const [showMaster, setShowMaster] = useState(false);

  // Jobs you can tailor for: tracked applications first, then top matches.
  const options = useMemo(() => {
    const seen = new Set<string>();
    const list: JobOption[] = [];
    const add = (o: JobOption) => {
      if (seen.has(o.id)) return;
      seen.add(o.id);
      list.push(o);
    };
    for (const a of applications) add({ id: a.jobId, label: `${a.job.title} · ${a.job.company} (tracked)` });
    for (const o of jobOptions) add(o);
    return list;
  }, [applications, jobOptions]);

  // Open the latest version for the job in the URL, if there is one.
  const selected = resumeVersions.find((v) => v.id === selectedId) ?? (initialJobId && selectedId === null ? resumeVersions.find((v) => v.jobId === initialJobId) : undefined) ?? null;

  useEffect(() => {
    if (!selected?.jobId || keywords[selected.jobId]) return;
    const app = applications.find((a) => a.jobId === selected.jobId);
    const job = selected.job ?? app?.job;
    let cancelled = false;
    prepareTailoring({ jobId: selected.jobId, title: job?.title, company: job?.company, description: job?.description }).then((r) => {
      if (!cancelled && r.ok) setKeywords((k) => ({ ...k, [selected.jobId!]: r.keywords }));
    });
    return () => {
      cancelled = true;
    };
  }, [selected, keywords, applications]);

  async function create() {
    if (!jobChoice) return;
    setBusy(true);
    setError("");
    const app = applications.find((a) => a.jobId === jobChoice);
    const r = await prepareTailoring({ jobId: jobChoice, title: app?.job.title, company: app?.job.company, description: app?.job.description });
    if (!r.ok) {
      setBusy(false);
      return setError(r.error);
    }
    const now = new Date().toISOString();
    const count = resumeVersions.filter((v) => v.jobId === jobChoice).length;
    const v: ResumeVersion = {
      id: `local-${crypto.randomUUID()}`,
      jobId: jobChoice,
      job: r.job,
      title: `${r.job.title} at ${r.job.company}${count ? ` (v${count + 1})` : ""}`,
      baseText: r.cvText,
      changes: r.changes,
      status: "draft",
      coverLetter: r.coverLetter,
      createdAt: now,
      updatedAt: now,
      isDemo: mode === "demo" || undefined,
    };
    setKeywords((k) => ({ ...k, [jobChoice]: r.keywords }));
    const saved = await saveVersion(v);
    setBusy(false);
    if (saved) {
      setSelectedId(saved.id);
      setTab("changes");
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
      <aside className="min-w-0 space-y-4">
        <Card>
          <CardHeader title="Master CV" description={hasCv ? "Your original. It's never changed here." : "Not uploaded yet"} />
          <div className="space-y-3 p-4 text-sm">
            {hasCv ? (
              <>
                <button onClick={() => setShowMaster((s) => !s)} className={buttonClass("secondary", "sm", "w-full")}>
                  <FileText className="h-3.5 w-3.5" /> {showMaster ? "Hide" : "View"} master CV text
                </button>
                <Link href="/profile" className="block text-center text-xs text-indigo-600 hover:underline dark:text-indigo-400">
                  Upload a newer CV
                </Link>
              </>
            ) : (
              <Link href="/profile" className={buttonClass("primary", "sm", "w-full")}>
                Upload your CV
              </Link>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Tailor for a job" />
          <div className="space-y-3 p-4">
            <select value={jobChoice} onChange={(e) => setJobChoice(e.target.value)} className={inputClass} aria-label="Job to tailor for">
              <option value="">Choose a job…</option>
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
            <Button className="w-full" disabled={!jobChoice || busy || !hasCv} onClick={create}>
              <Plus className="h-4 w-4" /> {busy ? "Preparing suggestions…" : "Create tailored version"}
            </Button>
            {error && <p className="text-xs text-red-600">{error}</p>}
            <p className="text-[11px] text-slate-500">Suggestions follow transparent rules, not AI yet. Nothing changes until you approve it.</p>
          </div>
        </Card>

        <Card>
          <CardHeader title="Version history" description={`${resumeVersions.length} tailored version${resumeVersions.length === 1 ? "" : "s"}`} />
          {resumeVersions.length === 0 ? (
            <p className="p-4 text-xs text-slate-500">None yet.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
              {resumeVersions.map((v) => (
                <li key={v.id}>
                  <button onClick={() => setSelectedId(v.id)} className={cn("block w-full px-4 py-3 text-left hover:bg-slate-50", selected?.id === v.id && "bg-indigo-50/60")}>
                    <span className="block truncate text-sm font-medium text-slate-900">{v.title}</span>
                    <span className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                      {v.status === "approved" ? <Badge tone="good">Approved</Badge> : <Badge>Draft</Badge>}
                      {v.isDemo && <DemoBadge />}
                      {fmt(v.updatedAt)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </aside>

      <div className="min-w-0 space-y-4">
        {showMaster && (
          <Card>
            <CardHeader title="Master CV (original text)" action={<button onClick={() => setShowMaster(false)} aria-label="Close" className="text-slate-400 hover:text-slate-700"><X className="h-4 w-4" /></button>} />
            <pre className="max-h-96 overflow-y-auto whitespace-pre-wrap p-5 font-sans text-sm text-slate-700">{masterCv}</pre>
          </Card>
        )}
        {selected ? (
          <VersionEditor key={selected.id} version={selected} keywords={selected.jobId ? keywords[selected.jobId] : undefined} tab={tab} setTab={setTab} onSave={saveVersion} onDelete={() => { removeVersion(selected.id); setSelectedId(null); }} onDuplicate={async () => {
            const now = new Date().toISOString();
            const copy = await saveVersion({ ...selected, id: `local-${crypto.randomUUID()}`, title: `${selected.title} (copy)`, status: "draft", createdAt: now, updatedAt: now });
            if (copy) setSelectedId(copy.id);
          }} />
        ) : (
          <EmptyState title="Choose a version, or create one for a job">
            Each tailored version starts from your master CV. You see every suggested change with its reason and the job requirement behind it, and only the changes you approve go into the final CV.
          </EmptyState>
        )}
      </div>
    </div>
  );
}

export function VersionEditor({
  version,
  keywords,
  tab,
  setTab,
  onSave,
  onDelete,
  onDuplicate,
  compact = false,
}: {
  version: ResumeVersion;
  keywords?: KeywordStatus[];
  tab: Tab;
  setTab: (t: Tab) => void;
  onSave: (v: ResumeVersion) => Promise<ResumeVersion | null>;
  onDelete?: () => void;
  onDuplicate?: () => void;
  /** Inside "Prepare my application": approval happens in the page's own action bar. */
  compact?: boolean;
}) {
  const finalText = useMemo(() => composeCv(version.baseText, version.changes), [version]);
  const pending = version.changes.filter((c) => c.status === "pending").length;
  const approved = version.changes.filter((c) => c.status === "approved").length;
  const [note, setNote] = useState("");
  const update = (patch: Partial<ResumeVersion>) => void onSave({ ...version, ...patch });
  const setChange = (id: string, patch: Partial<ResumeChange>) =>
    update({ changes: version.changes.map((c) => (c.id === id ? { ...c, ...patch } : c)), status: "draft" });
  const filename = `CV - ${version.job?.title ?? version.title}${version.job?.company ? ` - ${version.job.company}` : ""}`;

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-slate-900">{version.title}</h2>
            {version.status === "approved" ? <Badge tone="good">Approved</Badge> : <Badge>Draft</Badge>}
            {version.isDemo && <DemoBadge />}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {approved} approved · {pending} waiting for review · {version.changes.filter((c) => c.status === "rejected").length} rejected · created {fmt(version.createdAt)}
            {version.jobId && (
              <>
                {" · "}
                <Link href={`/jobs/${encodeURIComponent(version.jobId)}`} className="text-indigo-600 hover:underline dark:text-indigo-400">
                  view job
                </Link>
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => downloadDocx(finalText, filename)}>
            <Download className="h-3.5 w-3.5" /> DOCX
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={async () => {
              const r = await downloadPdf(finalText, filename);
              setNote(r.lostCharacters ? `${r.lostCharacters} characters (for example Arabic script) can't be shown in the PDF's standard font and appear as "?". Use the DOCX for those.` : "");
            }}
          >
            <Download className="h-3.5 w-3.5" /> PDF
          </Button>
          {!compact &&
            (version.status === "draft" ? (
              <Button size="sm" onClick={() => update({ status: "approved" })} title={pending ? "Suggestions still waiting are left out" : undefined}>
                <CheckCircle2 className="h-3.5 w-3.5" /> Approve final version
              </Button>
            ) : (
              <Button size="sm" variant="ghost" onClick={() => update({ status: "draft" })}>
                <RotateCcw className="h-3.5 w-3.5" /> Back to draft
              </Button>
            ))}
          {onDuplicate && (
            <Button size="sm" variant="ghost" onClick={onDuplicate} title="Duplicate as a new version">
              <CopyPlus className="h-3.5 w-3.5" />
            </Button>
          )}
          {onDelete && (
            <Button size="sm" variant="ghost" onClick={() => confirm(`Delete "${version.title}"? Your master CV is not affected.`) && onDelete()} title="Delete version">
              <Trash2 className="h-3.5 w-3.5 text-red-600" />
            </Button>
          )}
        </div>
      </div>
      {note && <p className="border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs text-amber-900">{note}</p>}
      {version.status === "approved" && pending > 0 && (
        <p className="border-b border-slate-100 bg-slate-50 px-5 py-2 text-xs text-slate-600">{pending} suggestion{pending === 1 ? " was" : "s were"} not reviewed, so the final CV leaves {pending === 1 ? "it" : "them"} out.</p>
      )}

      <nav className="flex gap-1 overflow-x-auto border-b border-slate-100 px-3" aria-label="Studio sections">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <button key={t} onClick={() => setTab(t)} aria-current={tab === t ? "page" : undefined} className={cn("-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm", tab === t ? "border-indigo-600 font-medium text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800")}>
            {TABS[t]}
            {t === "changes" && pending > 0 && <span className="ml-1.5 rounded-full bg-indigo-100 px-1.5 text-[11px] text-indigo-700">{pending}</span>}
          </button>
        ))}
      </nav>

      <div className="p-5">
        {tab === "changes" && (
          <ChangesList
            changes={version.changes}
            setChange={setChange}
            remove={(id) => update({ changes: version.changes.filter((c) => c.id !== id) })}
            approveAll={() => update({ changes: version.changes.map((c) => (c.status === "pending" ? { ...c, status: "approved" } : c)), status: "draft" })}
          />
        )}
        {tab === "compare" && (
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Master CV (original)</h3>
              <pre className="max-h-[32rem] overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-4 font-sans text-[13px] text-slate-700">{version.baseText}</pre>
            </div>
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Tailored (approved changes only)</h3>
              <pre className="max-h-[32rem] overflow-y-auto whitespace-pre-wrap rounded-lg bg-emerald-50/50 p-4 font-sans text-[13px] text-slate-800 ring-1 ring-emerald-100">{finalText}</pre>
            </div>
          </div>
        )}
        {tab === "keywords" && (
          <Keywords
            keywords={keywords}
            finalText={finalText}
            onAdd={(skill, evidence, importance) => update({ changes: [...version.changes, userAddition(skill, evidence, importance)], status: "draft" })}
          />
        )}
        {tab === "ats" && <Ats text={finalText} keywords={keywords ?? []} />}
        {tab === "facts" && <FactCheck master={version.baseText} finalText={finalText} changes={version.changes} coverLetter={version.coverLetter} />}
        {tab === "cover" && <CoverLetter value={version.coverLetter} onSave={(t) => update({ coverLetter: t })} filename={`Cover letter - ${version.job?.company ?? version.title}`} />}
      </div>
    </Card>
  );
}

const KIND_LABEL: Record<ResumeChange["kind"], string> = { summary: "Summary", skills: "Skills order", reorder: "Bullet order", wording: "Wording", addition: "Your addition" };

function ChangesList({
  changes,
  setChange,
  remove,
  approveAll,
}: {
  changes: ResumeChange[];
  setChange: (id: string, p: Partial<ResumeChange>) => void;
  remove: (id: string) => void;
  approveAll: () => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  if (changes.length === 0) return <p className="text-sm text-slate-500">No suggestions for this job: your CV already reads well for it. Check the Missing keywords tab.</p>;
  const pending = changes.filter((c) => c.status === "pending").length;
  return (
    <>
    {pending > 1 && (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-4 py-3 text-sm">
        <span className="text-slate-600">
          {pending} suggestions waiting. Each only reorders or rewords what&apos;s already in your CV.
        </span>
        <Button size="sm" variant="secondary" onClick={approveAll}>
          <Check className="h-3.5 w-3.5" /> Approve all {pending}
        </Button>
      </div>
    )}
    <ul className="space-y-4">
      {changes.map((c) => (
        <li key={c.id} className={cn("rounded-lg border p-4", c.status === "approved" ? "border-emerald-200 bg-emerald-50/30" : c.status === "rejected" ? "border-slate-200 bg-slate-50/60 opacity-75" : "border-slate-200")}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-700">
              {KIND_LABEL[c.kind]} · <span className="font-normal text-slate-500">{c.section}</span>
            </p>
            <Badge tone={c.status === "approved" ? "good" : c.status === "rejected" ? "neutral" : "accent"}>
              {c.status === "approved" ? (c.edited ? "Approved (edited by you)" : "Approved") : c.status === "rejected" ? "Rejected" : "Waiting for your review"}
            </Badge>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <div>
              <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">Original</p>
              <p className="whitespace-pre-line rounded-md bg-red-50/60 p-2.5 text-[13px] text-slate-700 ring-1 ring-red-100">{c.original || <em className="text-slate-400">(nothing here yet)</em>}</p>
            </div>
            <div>
              <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">Proposed</p>
              {editing === c.id ? (
                <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={Math.min(10, draft.split("\n").length + 2)} className={inputClass} autoFocus />
              ) : (
                <p className="whitespace-pre-line rounded-md bg-emerald-50/70 p-2.5 text-[13px] text-slate-800 ring-1 ring-emerald-100">{c.proposed}</p>
              )}
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-600">
            <span className="font-medium text-slate-700">Why: </span>
            {c.reason}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            <span className="font-medium text-slate-700">Job requirement: </span>
            {c.requirement}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {editing === c.id ? (
              <>
                <Button size="sm" onClick={() => { setChange(c.id, { proposed: draft.trim(), status: "approved", edited: true }); setEditing(null); }} disabled={!draft.trim()}>
                  <Check className="h-3.5 w-3.5" /> Save & approve
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
              </>
            ) : (
              <>
                {c.status !== "approved" && (
                  <Button size="sm" onClick={() => setChange(c.id, { status: "approved" })}>
                    <Check className="h-3.5 w-3.5" /> Approve
                  </Button>
                )}
                {c.status !== "rejected" && (
                  <Button size="sm" variant="secondary" onClick={() => setChange(c.id, { status: "rejected" })}>
                    <X className="h-3.5 w-3.5" /> Reject
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => { setDraft(c.proposed); setEditing(c.id); }}>
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Button>
                {c.status !== "pending" && c.kind !== "addition" && (
                  <Button size="sm" variant="ghost" onClick={() => setChange(c.id, { status: "pending" })}>
                    <RotateCcw className="h-3.5 w-3.5" /> Undo
                  </Button>
                )}
                {c.kind === "addition" && (
                  <Button size="sm" variant="ghost" onClick={() => remove(c.id)}>
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </Button>
                )}
              </>
            )}
          </div>
        </li>
      ))}
    </ul>
    </>
  );
}

function FactCheck({ master, finalText, changes, coverLetter }: { master: string; finalText: string; changes: ResumeChange[]; coverLetter: string }) {
  const { profileEvidence } = useWorkspace();
  const r = factCheck(master, finalText, changes, coverLetter, profileEvidence);
  const Icon = { pass: CheckCircle2, warn: AlertTriangle, fail: X };
  const color = { pass: "text-emerald-600", warn: "text-amber-600", fail: "text-red-600" };
  return (
    <div>
      <p className="text-sm text-slate-700">
        {r.problems === 0 ? (
          <span className="font-semibold text-emerald-700 dark:text-emerald-400">Nothing found that isn&apos;t backed by your master CV.</span>
        ) : (
          <span className="font-semibold text-red-700 dark:text-red-400">
            {r.problems} problem{r.problems === 1 ? "" : "s"} to fix before you send this.
          </span>
        )}
      </p>
      <p className="mt-1 text-xs text-slate-500">We compare the final CV and cover letter with your master CV, line by line. Anything new must come from you.</p>
      <ul className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200">
        {r.items.map((c) => {
          const I = Icon[c.status];
          return (
            <li key={c.label} className="flex gap-3 px-4 py-3">
              <I className={cn("mt-0.5 h-4 w-4 shrink-0", color[c.status])} aria-label={c.status} />
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-800">{c.label}</p>
                <p className="break-words text-xs text-slate-500">{c.detail}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Keywords({ keywords, finalText, onAdd }: { keywords?: KeywordStatus[]; finalText: string; onAdd: (skill: string, evidence: string, importance: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [evidence, setEvidence] = useState("");
  if (!keywords) return <p className="text-sm text-slate-500">Analysing the vacancy…</p>;
  if (keywords.length === 0) return <p className="text-sm text-slate-500">We couldn&apos;t identify specific skills in this advert. Read it carefully and mirror its wording where it is true for you.</p>;
  const lower = finalText.toLowerCase();
  const missing = keywords.filter((k) => !k.inCv && !lower.includes(k.name.toLowerCase()));
  const present = keywords.filter((k) => !missing.includes(k));
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Not found in your CV ({missing.length})</h3>
        {missing.length === 0 ? (
          <p className="mt-2 text-sm text-emerald-700 dark:text-emerald-400">Every skill we identified in the advert appears in this CV.</p>
        ) : (
          <>
            <p className="mt-1 text-xs text-slate-500">
              Only add a skill if you genuinely have it. You describe where you used it, in your own words, and we never add it for you.
            </p>
            <ul className="mt-3 space-y-2">
              {missing.map((k) => (
                <li key={k.name} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-800">
                      {k.name} <Badge tone={k.importance === "required" ? "warn" : "neutral"}>{k.importance}</Badge>
                    </span>
                    {open !== k.name && (
                      <button onClick={() => { setOpen(k.name); setEvidence(""); }} className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                        I have this skill
                      </button>
                    )}
                  </div>
                  {open === k.name && (
                    <div className="mt-2 space-y-2">
                      <label className="block text-xs text-slate-600">
                        Where did you use {k.name}? (one short line, true and specific)
                        <input value={evidence} onChange={(e) => setEvidence(e.target.value)} maxLength={300} className={cn(inputClass, "mt-1")} placeholder="e.g. Used it for monthly reporting at …" />
                      </label>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => { onAdd(k.name, evidence, k.importance); setOpen(null); }}>
                          Add to my skills
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setOpen(null)}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Already in your CV ({present.length})</h3>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {present.map((k) => (
            <Badge key={k.name} tone="good">
              {k.name}
            </Badge>
          ))}
        </div>
      </div>
    </div>
  );
}

function Ats({ text, keywords }: { text: string; keywords: KeywordStatus[] }) {
  const r = atsReport(text, keywords);
  const Icon = { pass: CheckCircle2, warn: AlertTriangle, fail: X };
  const color = { pass: "text-emerald-600", warn: "text-amber-600", fail: "text-red-600" };
  return (
    <div>
      <p className="text-sm text-slate-700">
        <span className="font-semibold">{r.passed} of {r.checks.length}</span> readability checks passed.
      </p>
      <p className="mt-1 text-xs text-slate-500">
        Our own transparent checklist of things that help any applicant tracking system, and people, read a CV. Real ATS products each work differently and their scoring is private, so no tool can promise a &quot;real ATS score&quot;.
      </p>
      <ul className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200">
        {r.checks.map((c) => {
          const I = Icon[c.status];
          return (
            <li key={c.label} className="flex gap-3 px-4 py-3">
              <I className={cn("mt-0.5 h-4 w-4 shrink-0", color[c.status])} aria-label={c.status} />
              <div>
                <p className="text-sm font-medium text-slate-800">{c.label}</p>
                <p className="text-xs text-slate-500">{c.detail}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function CoverLetter({ value, onSave, filename }: { value: string; onSave: (t: string) => void; filename: string }) {
  const [text, setText] = useState(value);
  const [saved, setSaved] = useState(false);
  const placeholders = (text.match(/\[[^\]]+\]/g) ?? []).length;
  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">
        A starting draft from facts in your profile. Fill in the [bracketed] parts yourself. We don&apos;t invent achievements or reasons.
      </p>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={16} className={cn(inputClass, "font-sans leading-relaxed")} maxLength={20000} />
      {placeholders > 0 && <p className="text-xs text-amber-700 dark:text-amber-400">{placeholders} [bracketed] part{placeholders === 1 ? "" : "s"} still to complete.</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => { onSave(text); setSaved(true); setTimeout(() => setSaved(false), 2000); }}>
          Save cover letter
        </Button>
        <Button size="sm" variant="secondary" onClick={() => navigator.clipboard.writeText(text)}>
          <Copy className="h-3.5 w-3.5" /> Copy
        </Button>
        <Button size="sm" variant="secondary" onClick={() => downloadDocx(text, filename)}>
          <Download className="h-3.5 w-3.5" /> DOCX
        </Button>
        {saved && <span className="text-xs text-emerald-700 dark:text-emerald-400">Saved</span>}
      </div>
    </div>
  );
}
