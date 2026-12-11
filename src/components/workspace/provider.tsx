"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createApplication, deleteApplication, saveAlertSettings, setJobMark, updateApplication } from "@/app/actions/workspace";
import { deleteResumeVersion, saveResumeVersion } from "@/app/actions/resumes";
import { autoFollowUp } from "@/lib/workspace/reminders";
import type { AlertSettings, Application, ApplicationPatch, JobMark, JobSnapshot, ResumeVersion, Stage, UserState, WorkspaceMode } from "@/lib/workspace/types";

/**
 * The user's saved jobs and applications, shared by every page.
 * Changes show instantly; they are then saved to the database (signed in)
 * or to this browser (demo). If saving fails, the change is undone and a message is shown.
 */

type Ctx = {
  mode: WorkspaceMode;
  /** False only for a moment in the demo, until this browser's saved demo changes are loaded. */
  ready: boolean;
  /** Facts from the user's confirmed profile, used by the fact check. */
  profileEvidence: string;
  marks: Record<string, JobMark>;
  applications: Application[];
  resumeVersions: ResumeVersion[];
  alerts: AlertSettings;
  error: string | null;
  clearError: () => void;
  mark: (job: JobSnapshot, mark: JobMark | null) => void;
  addApplication: (job: JobSnapshot, stage?: Stage) => Promise<Application | null>;
  updateApp: (id: string, patch: ApplicationPatch) => void;
  removeApp: (id: string) => void;
  saveVersion: (v: ResumeVersion) => Promise<ResumeVersion | null>;
  removeVersion: (id: string) => void;
  saveAlerts: (a: AlertSettings) => Promise<boolean>;
  resetDemo: () => void;
};

const WorkspaceContext = createContext<Ctx | null>(null);
const DEMO_KEY = "gyc-demo-state-v2";

export function useWorkspace(): Ctx {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return ctx;
}

function applyPatch(app: Application, patch: ApplicationPatch): Application {
  const now = new Date().toISOString();
  const next = { ...app, ...patch, updatedAt: now };
  if (patch.stage && patch.stage !== app.stage) {
    next.history = [...app.history, { stage: patch.stage, at: now }];
    if (patch.stage === "applied" && !app.appliedOn && patch.appliedOn === undefined) next.appliedOn = now.slice(0, 10);
    const follow = autoFollowUp({ from: app.stage, to: patch.stage, current: app.followUpOn, today: now.slice(0, 10), requested: patch.followUpOn });
    if (follow !== undefined) next.followUpOn = follow;
  }
  return next;
}

export function WorkspaceProvider({ mode, initial, profileEvidence = "", children }: { mode: WorkspaceMode; initial: UserState; profileEvidence?: string; children: ReactNode }) {
  const [state, setState] = useState<UserState>(initial);
  const [error, setError] = useState<string | null>(null);
  const loaded = useRef(false);
  const [ready, setReady] = useState(mode === "live");

  // Demo: restore this browser's own demo changes after the page loads.
  useEffect(() => {
    if (mode !== "demo") return;
    try {
      const raw = localStorage.getItem(DEMO_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<UserState>;
        // eslint-disable-next-line react-hooks/set-state-in-effect -- reading browser storage must happen after hydration
        setState((s) => ({
          marks: saved.marks ?? s.marks,
          applications: saved.applications ?? s.applications,
          resumeVersions: saved.resumeVersions ?? s.resumeVersions,
          alerts: saved.alerts ?? s.alerts,
        }));
      }
    } catch {
      /* ignore broken storage */
    }
    loaded.current = true;
    setReady(true);
  }, [mode]);

  useEffect(() => {
    if (mode === "demo" && loaded.current) localStorage.setItem(DEMO_KEY, JSON.stringify(state));
  }, [mode, state]);

  // Keep in step with fresh server data when navigating (signed-in users).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- server data changed; adopt it
    if (mode === "live") setState(initial);
  }, [mode, initial]);

  const fail = useCallback((previous: UserState, message: string) => {
    setState(previous);
    setError(message);
  }, []);

  const mark = useCallback<Ctx["mark"]>(
    (job, value) => {
      const previous = state;
      setState((s) => {
        const marks = { ...s.marks };
        if (value) marks[job.id] = value;
        else delete marks[job.id];
        return { ...s, marks };
      });
      if (mode === "live") void setJobMark(job, value).then((r) => !r.ok && fail(previous, r.error));
    },
    [mode, state, fail],
  );

  const addApplication = useCallback<Ctx["addApplication"]>(
    async (job, stage = "interested") => {
      const existing = state.applications.find((a) => a.jobId === job.id);
      if (existing) return existing;
      const now = new Date().toISOString();
      const draft: Application = {
        id: `local-${Math.random().toString(36).slice(2)}`,
        jobId: job.id,
        job,
        stage,
        appliedOn: null,
        contactName: "",
        contactEmail: "",
        followUpOn: null,
        notes: "",
        coverLetter: "",
        resumeVersionId: null,
        history: [{ stage, at: now }],
        createdAt: now,
        updatedAt: now,
        isDemo: mode === "demo" || undefined,
      };
      const previous = state;
      setState((s) => ({ ...s, applications: [draft, ...s.applications] }));
      if (mode === "demo") return draft;
      const r = await createApplication(job, stage);
      if (!r.ok) {
        fail(previous, r.error);
        return null;
      }
      setState((s) => ({ ...s, applications: s.applications.map((a) => (a.id === draft.id ? r.data : a)) }));
      return r.data;
    },
    [mode, state, fail],
  );

  const updateApp = useCallback<Ctx["updateApp"]>(
    (id, patch) => {
      const previous = state;
      setState((s) => ({ ...s, applications: s.applications.map((a) => (a.id === id ? applyPatch(a, patch) : a)) }));
      if (mode === "live") {
        void updateApplication(id, patch).then((r) => {
          if (!r.ok) fail(previous, r.error);
          else setState((s) => ({ ...s, applications: s.applications.map((a) => (a.id === id ? r.data : a)) }));
        });
      }
    },
    [mode, state, fail],
  );

  const removeApp = useCallback<Ctx["removeApp"]>(
    (id) => {
      const previous = state;
      setState((s) => ({ ...s, applications: s.applications.filter((a) => a.id !== id) }));
      if (mode === "live") void deleteApplication(id).then((r) => !r.ok && fail(previous, r.error));
    },
    [mode, state, fail],
  );

  const saveVersion = useCallback<Ctx["saveVersion"]>(
    async (v) => {
      const now = new Date().toISOString();
      const next = { ...v, updatedAt: now };
      const previous = state;
      setState((s) => {
        const exists = s.resumeVersions.some((x) => x.id === v.id);
        return { ...s, resumeVersions: exists ? s.resumeVersions.map((x) => (x.id === v.id ? next : x)) : [next, ...s.resumeVersions] };
      });
      if (mode === "demo") return next;
      const r = await saveResumeVersion(next);
      if (!r.ok) {
        fail(previous, r.error);
        return null;
      }
      setState((s) => ({
        ...s,
        resumeVersions: s.resumeVersions.map((x) => (x.id === v.id ? r.data : x)),
        applications: s.applications.map((a) => (a.resumeVersionId === v.id ? { ...a, resumeVersionId: r.data.id } : a)),
      }));
      return r.data;
    },
    [mode, state, fail],
  );

  const removeVersion = useCallback<Ctx["removeVersion"]>(
    (id) => {
      const previous = state;
      setState((s) => ({
        ...s,
        resumeVersions: s.resumeVersions.filter((x) => x.id !== id),
        applications: s.applications.map((a) => (a.resumeVersionId === id ? { ...a, resumeVersionId: null } : a)),
      }));
      if (mode === "live") void deleteResumeVersion(id).then((r) => !r.ok && fail(previous, r.error));
    },
    [mode, state, fail],
  );

  const saveAlerts = useCallback<Ctx["saveAlerts"]>(
    async (alerts) => {
      const previous = state;
      setState((s) => ({ ...s, alerts }));
      if (mode === "demo") return true;
      const r = await saveAlertSettings(alerts);
      if (!r.ok) {
        fail(previous, r.error);
        return false;
      }
      return true;
    },
    [mode, state, fail],
  );

  const resetDemo = useCallback(() => {
    localStorage.removeItem(DEMO_KEY);
    setState(initial);
  }, [initial]);

  const value = useMemo<Ctx>(
    () => ({
      mode,
      ready,
      profileEvidence,
      marks: state.marks,
      applications: state.applications,
      resumeVersions: state.resumeVersions,
      alerts: state.alerts,
      error,
      clearError: () => setError(null),
      mark,
      addApplication,
      updateApp,
      removeApp,
      saveVersion,
      removeVersion,
      saveAlerts,
      resetDemo,
    }),
    [mode, ready, profileEvidence, state, error, mark, addApplication, updateApp, removeApp, saveVersion, removeVersion, saveAlerts, resetDemo],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
      {error && (
        <div role="alert" className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-lg bg-inverse px-4 py-2.5 text-sm text-inverse-fg shadow-lg">
          {error}
          <button onClick={() => setError(null)} className="opacity-70 hover:opacity-100" aria-label="Dismiss">
            ✕
          </button>
        </div>
      )}
    </WorkspaceContext.Provider>
  );
}
