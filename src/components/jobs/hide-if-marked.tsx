"use client";

import type { ReactNode } from "react";
import { useWorkspace } from "@/components/workspace/provider";

/** Hides a job the user marked "not relevant" (marks live in the browser for the demo, so this runs there). */
export function HideIfMarked({ jobId, children }: { jobId: string; children: ReactNode }) {
  const { marks } = useWorkspace();
  return marks[jobId] === "hidden" ? null : <>{children}</>;
}

export function HiddenCount({ ids }: { ids: string[] }) {
  const { marks } = useWorkspace();
  const n = ids.filter((id) => marks[id] === "hidden").length;
  return n ? <span className="text-slate-400"> · {n} marked not relevant (hidden)</span> : null;
}
