"use client";

import { useState, useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { runSearchNow } from "@/app/actions/search-now";
import { buttonClass, cn } from "@/components/ui";

export function RunSearchButton({ demo }: { demo: boolean }) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <div className="flex flex-col items-end gap-1.5">
      <button
        className={buttonClass("primary")}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await runSearchNow();
            setMessage({ ok: r.ok, text: r.message });
          })
        }
      >
        <RefreshCw className={cn("h-4 w-4", pending && "animate-spin")} />
        {pending ? "Searching…" : "Run search now"}
      </button>
      {message && (
        <p role="status" className={cn("max-w-sm text-right text-xs", message.ok ? "text-slate-500" : "text-red-600")}>
          {message.text}
          {demo && " DEMO vacancies are fixed and never change."}
        </p>
      )}
    </div>
  );
}
