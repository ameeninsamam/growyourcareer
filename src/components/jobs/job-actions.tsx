"use client";

import Link from "next/link";
import { useState } from "react";
import { Bookmark, BookmarkCheck, EyeOff, FileText, Mail, Plus } from "lucide-react";
import { buttonClass, cn } from "@/components/ui";
import { useWorkspace } from "@/components/workspace/provider";
import { STAGE_LABELS, type JobSnapshot } from "@/lib/workspace/types";

/** Save / hide / track / tailor buttons for one job. */
export function JobActions({ job, layout = "full" }: { job: JobSnapshot; layout?: "full" | "compact" }) {
  const { marks, applications, mark, addApplication } = useWorkspace();
  const [busy, setBusy] = useState(false);
  const status = marks[job.id];
  const app = applications.find((a) => a.jobId === job.id);
  const q = encodeURIComponent(job.id);
  const small = layout === "compact";

  return (
    <div className={cn("flex flex-wrap items-center", small ? "gap-1" : "gap-2")}>
      <button
        onClick={() => mark(job, status === "saved" ? null : "saved")}
        className={buttonClass(status === "saved" ? "secondary" : "ghost", "sm", status === "saved" ? "text-indigo-700" : "")}
        aria-pressed={status === "saved"}
      >
        {status === "saved" ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
        {status === "saved" ? "Saved" : "Save"}
      </button>
      {app ? (
        <Link href="/applications" className={buttonClass("secondary", "sm")}>
          In tracker: {STAGE_LABELS[app.stage]}
        </Link>
      ) : (
        <button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await addApplication(job, "interested");
            setBusy(false);
          }}
          className={buttonClass("ghost", "sm")}
        >
          <Plus className="h-3.5 w-3.5" /> Track
        </button>
      )}
      <Link href={`/resume?job=${q}`} className={buttonClass(small ? "ghost" : "primary", "sm")}>
        <FileText className="h-3.5 w-3.5" /> Tailor my CV
      </Link>
      {!small && (
        <Link href={`/resume?job=${q}&tab=cover`} className={buttonClass("ghost", "sm")}>
          <Mail className="h-3.5 w-3.5" /> Cover letter
        </Link>
      )}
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
