"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp } from "lucide-react";
import { askAssistant } from "@/app/actions/assistant";
import { useWorkspace } from "@/components/workspace/provider";
import { Card, cn, inputClass } from "@/components/ui";
import type { Answer } from "@/lib/assistant/answer";

type Turn = { q: string; a?: Answer };

const SUGGESTIONS = [
  "Which five jobs should I prioritise today?",
  "What skills am I missing?",
  "Which countries have the best opportunities for me?",
  "What salary should I ask for?",
  "Prepare me for my next interview",
  "Improve my CV",
];

export function AssistantChat() {
  const { applications } = useWorkspace();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns]);

  async function ask(q: string) {
    const question = q.trim();
    if (!question || busy) return;
    setText("");
    setBusy(true);
    setTurns((t) => [...t, { q: question }]);
    const a = await askAssistant(question, applications.map((x) => ({ jobId: x.jobId, stage: x.stage })));
    setTurns((t) => t.map((turn, i) => (i === t.length - 1 ? { ...turn, a } : turn)));
    setBusy(false);
  }

  return (
    <Card className="flex min-h-[60vh] flex-col">
      <div className="flex-1 space-y-6 overflow-y-auto p-5" aria-live="polite">
        {turns.length === 0 && (
          <div className="mx-auto max-w-xl py-8 text-center">
            <p className="text-sm font-medium text-slate-900">Ask about your job search</p>
            <p className="mt-1 text-sm text-slate-500">Answers come from your profile, CV, matches and tracker, with links to the evidence.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => ask(s)} className="rounded-full border border-slate-200 bg-surface px-3 py-1.5 text-xs text-slate-700 hover:border-indigo-300 hover:text-indigo-700">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {turns.map((t, i) => (
          <div key={i} className="space-y-3">
            <div className="flex justify-end">
              <p className="max-w-[85%] rounded-2xl rounded-br-sm bg-indigo-600 px-4 py-2 text-sm text-white">{t.q}</p>
            </div>
            {t.a ? (
              <div className="max-w-[92%] rounded-2xl rounded-bl-sm border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm text-slate-700">
                <p className="font-semibold text-slate-900">{t.a.title}</p>
                {t.a.paragraphs.map((p, k) => (
                  <p key={k} className="mt-2">
                    {p}
                  </p>
                ))}
                {t.a.bullets.length > 0 && (
                  <ul className="mt-2 list-disc space-y-1 pl-5">
                    {t.a.bullets.map((b, k) => (
                      <li key={k}>
                        {t.a!.title.startsWith("Here's what") ? (
                          <button onClick={() => ask(b)} className="text-left text-indigo-700 hover:underline dark:text-indigo-400">
                            {b}
                          </button>
                        ) : (
                          b
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {t.a.evidence.length > 0 && (
                  <div className="mt-3 border-t border-slate-200 pt-2">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Evidence used</p>
                    <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                      {t.a.evidence.map((e, k) => (
                        <li key={k}>
                          <Link href={e.href} className="text-indigo-600 hover:underline dark:text-indigo-400">
                            {e.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {t.a.note && <p className="mt-2 text-xs text-slate-500">{t.a.note}</p>}
              </div>
            ) : (
              <p className="text-xs text-slate-400">Thinking…</p>
            )}
          </div>
        ))}
        <div ref={end} />
      </div>
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void ask(text);
        }}
        className="flex gap-2 border-t border-slate-100 p-3"
      >
        <label className="sr-only" htmlFor="q">
          Your question
        </label>
        <input id="q" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="Ask about jobs, skills, salary or interviews…" className={inputClass} autoComplete="off" />
        <button type="submit" disabled={busy || !text.trim()} className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-indigo-600 text-white disabled:opacity-40")} aria-label="Send">
          <ArrowUp className="h-4 w-4" />
        </button>
      </form>
    </Card>
  );
}
