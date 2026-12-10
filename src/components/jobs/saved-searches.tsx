"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BookmarkPlus, X } from "lucide-react";
import { deleteSearch, saveSearch, type SavedSearch } from "@/app/actions/searches";
import { buttonClass, inputClass } from "@/components/ui";
import { useWorkspace } from "@/components/workspace/provider";

const DEMO_KEY = "gyc-demo-searches";
const DEMO_DEFAULTS: SavedSearch[] = [
  { id: "demo-1", name: "Audit roles in the GCC", query: "?q=audit&sort=match" },
  { id: "demo-2", name: "Remote finance jobs", query: "?q=finance&remote=remote" },
];

export function SavedSearches({ initial, currentQuery }: { initial: SavedSearch[]; currentQuery: string }) {
  const { mode } = useWorkspace();
  const [items, setItems] = useState<SavedSearch[]>(initial);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (mode !== "demo") return;
    try {
      const raw = localStorage.getItem(DEMO_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read browser storage after hydration
      setItems(raw ? JSON.parse(raw) : DEMO_DEFAULTS);
    } catch {
      setItems(DEMO_DEFAULTS);
    }
  }, [mode]);

  const persistDemo = (next: SavedSearch[]) => {
    setItems(next);
    localStorage.setItem(DEMO_KEY, JSON.stringify(next));
  };

  const add = async () => {
    setError("");
    const label = name.trim() || "My search";
    if (mode === "demo") {
      persistDemo([...items, { id: `demo-${Date.now()}`, name: label, query: currentQuery }]);
    } else {
      const saved = await saveSearch(label, currentQuery);
      if (!saved) return setError("Couldn't save the search.");
      setItems([...items, saved]);
    }
    setNaming(false);
    setName("");
  };

  const remove = async (id: string) => {
    if (mode === "demo") return persistDemo(items.filter((i) => i.id !== id));
    const previous = items;
    setItems(items.filter((i) => i.id !== id));
    if (!(await deleteSearch(id))) setItems(previous);
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Saved searches</p>
        {currentQuery && !naming && (
          <button onClick={() => setNaming(true)} className="flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400">
            <BookmarkPlus className="h-3.5 w-3.5" /> Save current
          </button>
        )}
      </div>
      {naming && (
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Name this search" maxLength={80} className={`${inputClass} h-8 py-1 text-xs`} />
          <button className={buttonClass("primary", "sm")}>Save</button>
        </form>
      )}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
      {items.length === 0 ? (
        <p className="mt-2 text-xs text-slate-500">Set some filters, then save them here to rerun with one click.</p>
      ) : (
        <ul className="mt-2 space-y-1">
          {items.map((s) => (
            <li key={s.id} className="group flex items-center justify-between gap-2 rounded-md px-2 py-1 hover:bg-slate-50">
              <Link href={`/jobs${s.query}`} className="truncate text-sm text-slate-700 hover:text-slate-900">
                {s.name}
              </Link>
              <button onClick={() => void remove(s.id)} className="text-slate-400 opacity-0 hover:text-slate-700 group-hover:opacity-100 focus:opacity-100" aria-label={`Delete saved search ${s.name}`}>
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
