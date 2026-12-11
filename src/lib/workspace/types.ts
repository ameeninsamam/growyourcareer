/** Types shared by the server and the browser for the user's workspace. */
import type { RemoteType } from "@/lib/jobs/types";
import type { MatchBand } from "@/lib/matching/score";

export type WorkspaceMode = "demo" | "live";

/** A small copy of a job, kept with saved jobs and applications so they survive the advert being removed. */
export type JobSnapshot = {
  id: string;
  title: string;
  company: string;
  place: string;
  remoteType: RemoteType;
  sourceName: string;
  applyUrl: string;
  salaryText?: string;
  postedAt: string;
  /** Closing date, when the advert gives one. Used for deadline reminders. */
  closesAt?: string;
  score?: number;
  band?: MatchBand;
  isDemo?: boolean;
  /** Only for jobs the user added by hand: the advert text they pasted. */
  description?: string;
  manual?: boolean;
};

export type JobMark = "saved" | "hidden";

export const STAGES = [
  "interested",
  "shortlisted",
  "cv_tailored",
  "ready",
  "applied",
  "assessment",
  "interview",
  "offer",
  "rejected",
] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_LABELS: Record<Stage, string> = {
  interested: "Interested",
  shortlisted: "Shortlisted",
  cv_tailored: "CV tailored",
  ready: "Ready to apply",
  applied: "Applied",
  assessment: "Assessment",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
};

export function isStage(v: unknown): v is Stage {
  return typeof v === "string" && (STAGES as readonly string[]).includes(v);
}

export type Application = {
  id: string;
  jobId: string;
  job: JobSnapshot;
  stage: Stage;
  appliedOn: string | null; // YYYY-MM-DD
  contactName: string;
  contactEmail: string;
  followUpOn: string | null; // YYYY-MM-DD
  notes: string;
  coverLetter: string;
  resumeVersionId: string | null;
  history: { stage: Stage; at: string }[];
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
};

export type ApplicationPatch = Partial<
  Pick<Application, "stage" | "appliedOn" | "contactName" | "contactEmail" | "followUpOn" | "notes" | "coverLetter" | "resumeVersionId">
>;

export type ChangeStatus = "pending" | "approved" | "rejected";

/** One proposed change to the CV. Only approved changes reach the final document. */
export type ResumeChange = {
  id: string;
  kind: "summary" | "skills" | "reorder" | "wording" | "addition";
  section: string;
  original: string;
  proposed: string;
  reason: string;
  requirement: string;
  status: ChangeStatus;
  /** True when the user edited the proposed text themselves. */
  edited?: boolean;
};

export type ResumeVersion = {
  id: string;
  jobId: string | null;
  job: JobSnapshot | null;
  title: string;
  baseText: string;
  changes: ResumeChange[];
  status: "draft" | "approved";
  coverLetter: string;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
};

/** Job-alert settings. They control in-app alerts; listings themselves refresh automatically. */
export type AlertSettings = {
  paused: boolean;
  minScore: number;
  countries: string[]; // ISO codes; empty = any
  excludeBelowSalary: boolean;
  followUpReminders: boolean;
};

export const DEFAULT_ALERTS: AlertSettings = { paused: false, minScore: 85, countries: [], excludeBelowSalary: false, followUpReminders: true };

/** A new job offered to the alert list, with the facts the filters need. */
export type AlertCandidate = JobSnapshot & { countryCode?: string; belowExpectation?: boolean };

export type UserState = {
  marks: Record<string, JobMark>;
  applications: Application[];
  resumeVersions: ResumeVersion[];
  alerts: AlertSettings;
};

/** Stages that count as "applied or further along" for metrics. */
export const SUBMITTED_STAGES: Stage[] = ["applied", "assessment", "interview", "offer", "rejected"];
