"use client";

import Link from "next/link";
import { Bookmark, BookmarkCheck, EyeOff, Sparkles } from "lucide-react";
import { buttonClass, cn } from "@/components/ui";
import { useWorkspace } from "@/components/workspace/provider";
import { STAGE_LABELS, STAGES, type JobSnapshot } from "@/lib/workspace/types";

/** The one main action for a job (prepare / continue the application), plus Save and Not relevant. */
export function JobActions({ job, layout = "full", showPrepare = true }: { job: JobSnapshot; layout?: "full" | "compact"; showPrepare?: boolean }) {
  const { marks, mark } = useWorkspace();
  const status = marks[job.id];
  const small = layout === "compact";

  return (
    <div className={cn("flex flex-wrap items-center", small ? "gap-1" : "gap-2")}>
      {showPrepare && <PrepareButton job={job} size="sm" />}
      <button
        onClick={() => mark(job, status === "saved" ? null : "saved")}
        className={buttonClass(status === "saved" ? "secondary" : "ghost", "sm", status === "saved" ? "text-indigo-700" : "")}
        aria-pressed={status === "saved"}
      >
        {status === "saved" ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
        {status === "saved" ? "Saved" : "Save"}
      </button>
      <button
        onClick={() => mark(job, status === "hidden" ? null : "hidden")}
        className={buttonClass("ghost", "sm", "text-slate-500")}
        aria-pressed={status === "hidden"}
        title="Hide this job from your matches"
      >
        <EyeOff className="h-3.5 w-3.5" /> {status === "hidden" ? "Hidden (undo)" : "Not relevant"}
      </button>
    </div>
  );
}

/** "Prepare my application", or where the application has got to if it's already under way. */
export function PrepareButton({ job, size = "md", className = "" }: { job: JobSnapshot; size?: "sm" | "md" | "lg"; className?: string }) {
  const { applications } = useWorkspace();
  const app = applications.find((a) => a.jobId === job.id);
  const href = `/prepare/${encodeURIComponent(job.id)}`;
  if (app && STAGES.indexOf(app.stage) >= STAGES.indexOf("applied")) {
    return (
      <Link href="/applications" className={buttonClass("secondary", size, className)}>
        {STAGE_LABELS[app.stage]}: view in Applications
      </Link>
    );
  }
  const label = app?.resumeVersionId ? (app.stage === "ready" ? "Review & submit" : "Continue my application") : "Prepare my application";
  return (
    <Link href={href} className={buttonClass("primary", size, className)}>
      <Sparkles className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} /> {label}
    </Link>
  );
}
