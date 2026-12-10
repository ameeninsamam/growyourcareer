"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell, LogIn } from "lucide-react";
import { signOut } from "@/app/profile/actions";
import { useWorkspace } from "@/components/workspace/provider";
import type { AlertCandidate } from "@/lib/workspace/types";
import { Popover } from "./popover";
import { ThemeToggle } from "./theme-toggle";

const READ_KEY = "gyc-notifications-read";

type Item = { id: string; href: string; title: string; detail: string };

export function NotificationMenu({ newMatches, today }: { newMatches: AlertCandidate[]; today: string }) {
  const { applications, marks, alerts } = useWorkspace();
  const items: Item[] = [];
  for (const a of applications) {
    if (alerts.followUpReminders && a.followUpOn && a.followUpOn <= today && !["offer", "rejected"].includes(a.stage)) {
      items.push({ id: `f:${a.id}:${a.followUpOn}`, href: "/applications", title: `Follow up: ${a.job.title}`, detail: `${a.job.company} · due ${a.followUpOn}` });
    }
  }
  const matches = alerts.paused
    ? []
    : newMatches.filter(
        (j) =>
          (j.score ?? 0) >= alerts.minScore &&
          (alerts.countries.length === 0 || (j.countryCode && alerts.countries.includes(j.countryCode))) &&
          !(alerts.excludeBelowSalary && j.belowExpectation),
      );
  for (const j of matches.slice(0, 8)) {
    if (marks[j.id] === "hidden" || applications.some((a) => a.jobId === j.id)) continue;
    items.push({ id: `m:${j.id}`, href: `/jobs/${encodeURIComponent(j.id)}`, title: `New match (${j.score}%): ${j.title}`, detail: `${j.company} · ${j.place}` });
  }
  const [read, setRead] = useState<string[]>([]);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read browser storage after hydration
      setRead(JSON.parse(localStorage.getItem(READ_KEY) ?? "[]"));
    } catch {
      /* ignore */
    }
  }, []);
  const unread = items.filter((i) => !read.includes(i.id)).length;

  return (
    <Popover
      label={`Notifications${unread ? ` (${unread} unread)` : ""}`}
      button={
        <span className="relative">
          <Bell className="h-[18px] w-[18px]" strokeWidth={1.75} />
          {unread > 0 && <span className="absolute -right-1 -top-1 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-indigo-600 px-0.5 text-[9px] font-semibold text-white">{unread}</span>}
        </span>
      }
    >
      <div className="flex items-center justify-between px-3 py-2">
        <p className="text-xs font-semibold text-slate-900">Notifications</p>
        {items.length > 0 && (
          <button
            className="text-[11px] text-slate-500 hover:text-slate-900"
            onClick={() => {
              const ids = items.map((i) => i.id);
              localStorage.setItem(READ_KEY, JSON.stringify(ids));
              setRead(ids);
            }}
          >
            Mark all read
          </button>
        )}
      </div>
      {items.length === 0 ? (
        <p className="px-3 pb-3 text-xs text-slate-500">{alerts.paused ? "Job alerts are paused in Settings." : "Nothing new. New matches and follow-up reminders appear here."}</p>
      ) : (
        <ul className="max-h-80 overflow-auto">
          {items.slice(0, 10).map((i) => (
            <li key={i.id}>
              <Link href={i.href} className="block rounded-lg px-3 py-2 hover:bg-slate-50">
                <p className={`text-xs ${read.includes(i.id) ? "text-slate-500" : "font-medium text-slate-900"}`}>{i.title}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">{i.detail}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="border-t border-slate-100 px-3 py-2">
        <Link href="/settings#notifications" className="text-[11px] text-slate-500 hover:text-slate-900">
          Notification settings
        </Link>
      </div>
    </Popover>
  );
}

export function UserMenu({ email, name }: { email: string | null; name: string }) {
  const { mode } = useWorkspace();
  if (mode === "demo") {
    return (
      <Link href="/login" className="flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-medium text-white hover:bg-indigo-500">
        <LogIn className="h-3.5 w-3.5" /> Sign in
      </Link>
    );
  }
  const initials = (name || email || "?").split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");
  return (
    <Popover
      label="Account menu"
      width="w-64"
      button={<span className="grid h-7 w-7 place-items-center rounded-full bg-indigo-100 text-[11px] font-semibold text-indigo-700">{initials}</span>}
    >
      <div className="px-3 py-2">
        <p className="truncate text-xs font-medium text-slate-900">{name || "Your account"}</p>
        <p className="truncate text-[11px] text-slate-500">{email}</p>
      </div>
      <div className="border-t border-slate-100 py-1">
        <Link href="/profile" className="block rounded-md px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50">Profile & Preferences</Link>
        <Link href="/settings" className="block rounded-md px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50">Settings</Link>
      </div>
      <div className="border-t border-slate-100 px-3 py-2">
        <ThemeToggle />
      </div>
      <form action={signOut} className="border-t border-slate-100 py-1">
        <button className="w-full rounded-md px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50">Sign out</button>
      </form>
    </Popover>
  );
}
