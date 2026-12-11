"use client";

import { useState, type ReactNode } from "react";
import { SlidersHorizontal } from "lucide-react";

/** Filters stay folded away until asked for (open automatically when some are in use). */
export function FiltersDisclosure({ activeCount, defaultOpen = false, children }: { activeCount: number; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex items-center gap-2 rounded-lg border border-slate-200 bg-surface px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
      >
        <SlidersHorizontal className="h-4 w-4 text-slate-500" /> Refine{activeCount ? ` (${activeCount} active)` : ""}
      </button>
      {open && <div className="mt-3">{children}</div>}
    </div>
  );
}
