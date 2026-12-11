"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Circle, ExternalLink, Loader2, Send, XCircle } from "lucide-react";
import { prepareTailoring } from "@/app/actions/tailor";
import { VersionEditor, type Tab } from "@/components/resume/studio";
import { Badge, Button, buttonClass, Card, cn, DemoBadge, EmptyState, ScorePill } from "@/components/ui";
import { useWorkspace } from "@/components/workspace/provider";
import { atsReport } from "@/lib/resume/ats";
import { factCheck } from "@/lib/resume/fact-check";
import { composeCv, type KeywordStatus } from "@/lib/resume/tailor";
import { STAGES, STAGE_LABELS, type JobSnapshot, type ResumeVersion, type Stage } from "@/lib/workspace/types";

type StepState = "waiting" | "running" | "done" | "failed";
const STEP_LABELS = [
  "Read the job description and its requirements",
  "Pick the most relevant evidence from your master CV",
  "Draft a tailored CV (suggestions only, for your approval)",
  "Draft a cover letter",
  "Run ATS readability and fact checks",
  "Save both documents against this vacancy",
] as const;

const before = (a: Stage, b: Stage) => STAGES.indexOf(a) < STAGES.indexOf(b);

export function PrepareFlow({ jobId, listedJob, hasCv, demo }: { jobId: string; listedJob: JobSnapshot | null; hasCv: boolean; demo: boolean }) {
  const { applications, resumeVersions, addApplication, updateApp, saveVersion, profileEvidence, ready: loaded } = useWorkspace();
  const app = applications.find((a) => a.jobId === jobId);
  const job = listedJob ?? app?.job ?? null;
  const existing = resumeVersions.find((v) => v.id === app?.resumeVersionId) ?? resumeVersions.find((v) => v.jobId === jobId);

  const [steps, setSteps] = useState<StepState[]>(() => STEP_LABELS.map(() => "waiting"));
  const [error, setError] = useState("");
  const [chosenId, setVersionId] = useState<string | null>(null);
  const versionId = chosenId ?? existing?.id ?? null;
  const [keywords, setKeywords] = useState<KeywordStatus[] | undefined>();
  const [tab, setTab] = useState<Tab>("changes");
  const started = useRef(false);

  const version = resumeVersions.find((v) => v.id === versionId) ?? null;
  const currentApp = applications.find((a) => a.jobId === jobId);

  async function run() {
    if (!job) return;
    setError("");
    const mark = (i: number, s: StepState) => setSteps((x) => x.map((v, j) => (j === i ? s : v)));
    mark(0, "running");
    mark(1, "running");
    const r = await prepareTailoring({ jobId, title: job.title, company: job.company, description: job.description });
    if (!r.ok) {
      mark(0, "failed");
      mark(1, "waiting");
      setError(r.error);
      return;
    }
    setKeywords(r.keywords);
    mark(0, "done");
    mark(1, "done");
    mark(2, "done");
    mark(3, "done");
    mark(4, "done"); // checks run on the page from the saved draft, below
    mark(5, "running");
    const now = new Date().toISOString();
    const count = resumeVersions.filter((v) => v.jobId === jobId).length;
    const draft: ResumeVersion = {
      id: `local-${crypto.randomUUID()}`,
      jobId,
      job: r.job,
      title: `${r.job.title} at ${r.job.company}${count ? ` (v${count + 1})` : ""}`,
      baseText: r.cvText,
      changes: r.changes,
      status: "draft",
      coverLetter: r.coverLetter,
      createdAt: now,
      updatedAt: now,
      isDemo: demo || undefined,
    };
    const saved = await saveVersion(draft);
    if (!saved) {
      mark(5, "failed");
      setError("Your documents were prepared but couldn't be saved. Please try again.");
      return;
    }
    setVersionId(saved.id);
    const tracked = currentApp ?? (await addApplication(r.job.manual ? { ...r.job, description: job.description } : r.job, "cv_tailored"));
    if (!tracked) {
      mark(5, "failed");
      setError("Your CV was saved, but the vacancy couldn't be added to your applications. Please try again.");
      return;
    }
    updateApp(tracked.id, {
      resumeVersionId: saved.id,
      coverLetter: r.coverLetter,
      ...(before(tracked.stage, "cv_tailored") ? { stage: "cv_tailored" as const } : {}),
    });
    mark(5, "done");
  }

  // Runs once, automatically, when the page opens and nothing has been prepared yet.
  // (Waits until saved data is loaded, so an existing application is never prepared twice.)
  useEffect(() => {
    if (!loaded || started.current) return;
    started.current = true;
    if (existing || !job || !hasCv) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- starting the preparation is the point of opening this page
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run exactly once, after loading
  }, [loaded]);

  // Keyword analysis for a version prepared earlier.
  useEffect(() => {
    if (keywords || !version || !job || !hasCv) return;
    let cancelled = false;
    prepareTailoring({ jobId, title: job.title, company: job.company, description: job.description }).then((r) => {
      if (!cancelled && r.ok) setKeywords(r.keywords);
    });
    return () => {
      cancelled = true;
    };
  }, [keywords, version, job, jobId, hasCv]);

  const finalText = useMemo(() => (version ? composeCv(version.baseText, version.changes) : ""), [version]);
  const facts = useMemo(() => (version ? factCheck(version.baseText, finalText, version.changes, version.coverLetter, profileEvidence) : null), [version, finalText, profileEvidence]);
  const ats = useMemo(() => (version ? atsReport(finalText, keywords ?? []) : null), [version, finalText, keywords]);
  const pending = version?.changes.filter((c) => c.status === "pending").length ?? 0;

  if (!job) {
    return (
      <div className="mt-6">
        <EmptyState title="This vacancy is no longer listed" action={<Link href="/applications" className={buttonClass("secondary", "sm")}>Open Applications</Link>}>
          It may have closed. If you&apos;re still applying, add it by hand in Applications with its description.
        </EmptyState>
      </div>
    );
  }

  const stage = currentApp?.stage;
  const submitted = stage && !before(stage, "applied");
  const ready = version?.status === "approved";

  return (
    <div className="mt-3 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-indigo-600 dark:text-indigo-400">Prepare my application</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">{job.title}</h1>
            {job.isDemo && <DemoBadge />}
          </div>
          <p className="mt-0.5 text-sm text-slate-600">
            {job.company} · {job.place}
            {stage && (
              <>
                {" · "}
                <Badge tone={submitted ? "good" : "accent"}>{STAGE_LABELS[stage]}</Badge>
              </>
            )}
          </p>
        </div>
        {job.score !== undefined && job.band && <ScorePill score={job.score} band={job.band} />}
      </div>

      {!hasCv ? (
        <EmptyState title="Upload your CV first" action={<Link href="/welcome" className={buttonClass("primary", "sm")}>Upload my CV</Link>}>
          Your application is built only from your real CV, so we need it before we can prepare anything.
        </EmptyState>
      ) : (
        <>
          {!version && !loaded && <div className="h-40 animate-pulse rounded-xl bg-slate-100" aria-label="Loading" />}
          {!version && loaded && (
            <Card className="p-5">
              <ol className="space-y-2.5" aria-label="Preparation steps" aria-live="polite">
                {STEP_LABELS.map((label, i) => {
                  const s = steps[i];
                  const Icon = s === "done" ? CheckCircle2 : s === "running" ? Loader2 : s === "failed" ? XCircle : Circle;
                  return (
                    <li key={label} className="flex items-center gap-3 text-sm">
                      <Icon className={cn("h-4 w-4 shrink-0", s === "done" ? "text-emerald-600" : s === "running" ? "animate-spin text-indigo-600" : s === "failed" ? "text-red-600" : "text-slate-300")} />
                      <span className={s === "waiting" ? "text-slate-400" : "text-slate-700"}>{label}</span>
                    </li>
                  );
                })}
              </ol>
              {error && (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <p className="text-sm text-red-600">{error}</p>
                  <Button size="sm" onClick={() => void run()}>
                    Try again
                  </Button>
                </div>
              )}
              <p className="mt-4 text-xs text-slate-500">Prepared with transparent rules from your own CV (no AI yet). Nothing is final until you approve it, and nothing is sent anywhere.</p>
            </Card>
          )}

          {version && facts && ats && (
            <>
              <section aria-label="Checks" className="grid gap-3 sm:grid-cols-3">
                <CheckTile
                  tone={pending ? "warn" : "pass"}
                  title={pending ? `${pending} suggestion${pending === 1 ? "" : "s"} to review` : "All suggestions reviewed"}
                  detail={`${version.changes.filter((c) => c.status === "approved").length} approved · only approved changes are used`}
                  onClick={() => setTab("changes")}
                />
                <CheckTile
                  tone={facts.problems ? "fail" : facts.warnings ? "warn" : "pass"}
                  title={facts.problems ? `Fact check: ${facts.problems} problem${facts.problems === 1 ? "" : "s"}` : "Fact check passed"}
                  detail={facts.warnings ? `${facts.warnings} thing${facts.warnings === 1 ? "" : "s"} to double-check` : "Everything is backed by your master CV"}
                  onClick={() => setTab("facts")}
                />
                <CheckTile
                  tone={ats.passed === ats.checks.length ? "pass" : "warn"}
                  title={`ATS readability: ${ats.passed} of ${ats.checks.length}`}
                  detail="Our transparent checklist, not a real ATS score"
                  onClick={() => setTab("ats")}
                />
              </section>

              <VersionEditor key={version.id} version={version} keywords={keywords} tab={tab} setTab={setTab} onSave={saveVersion} compact />

              <Card className="sticky bottom-16 z-20 flex flex-wrap items-center justify-between gap-3 p-4 shadow-md md:bottom-4">
                <p className="text-sm text-slate-600">
                  {submitted
                    ? `Recorded as ${STAGE_LABELS[stage!].toLowerCase()}. We'll remind you to follow up.`
                    : ready
                      ? "Approved. Apply on the employer's site, then record it here."
                      : facts.problems
                        ? "Fix the fact-check problems before approving."
                        : "Review the CV and cover letter, then approve."}
                </p>
                <div className="flex flex-wrap gap-2">
                  {!ready && (
                    <Button
                      disabled={facts.problems > 0}
                      onClick={() => {
                        void saveVersion({ ...version, status: "approved" });
                        if (currentApp && before(currentApp.stage, "ready")) updateApp(currentApp.id, { stage: "ready", resumeVersionId: version.id, coverLetter: version.coverLetter });
                      }}
                    >
                      <CheckCircle2 className="h-4 w-4" /> Approve CV and cover letter
                    </Button>
                  )}
                  {ready && !submitted && (
                    <>
                      {job.isDemo || !job.applyUrl ? (
                        <span className={buttonClass("secondary", "md", "pointer-events-none opacity-60")}>{job.isDemo ? "DEMO, no real application page" : "No application link"}</span>
                      ) : (
                        <a href={job.applyUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary")}>
                          Open application page <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                      <Button
                        onClick={() => {
                          if (!currentApp) return;
                          if (confirm("Record this application as submitted? We never submit for you, so only do this once you've applied on the employer's site.")) {
                            updateApp(currentApp.id, { stage: "applied", resumeVersionId: version.id, coverLetter: version.coverLetter });
                          }
                        }}
                      >
                        <Send className="h-4 w-4" /> I&apos;ve submitted it
                      </Button>
                    </>
                  )}
                  {(ready || submitted) && (
                    <Link href="/applications" className={buttonClass("ghost")}>
                      Applications
                    </Link>
                  )}
                </div>
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}

function CheckTile({ tone, title, detail, onClick }: { tone: "pass" | "warn" | "fail"; title: string; detail: string; onClick: () => void }) {
  const Icon = tone === "pass" ? CheckCircle2 : tone === "warn" ? AlertTriangle : XCircle;
  return (
    <button onClick={onClick} className="flex items-start gap-3 rounded-xl border border-slate-200 bg-surface p-4 text-left shadow-sm hover:border-slate-300">
      <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", tone === "pass" ? "text-emerald-600" : tone === "warn" ? "text-amber-600" : "text-red-600")} />
      <span className="min-w-0">
        <span className="block text-sm font-medium text-slate-900">{title}</span>
        <span className="block text-xs text-slate-500">{detail}</span>
      </span>
    </button>
  );
}
