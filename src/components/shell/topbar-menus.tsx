"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell, LogIn } from "lucide-react";
import { signOut } from "@/app/profile/actions";
import { useWorkspace } from "@/components/workspace/provider";
import { STAGES, type AlertCandidate, type JobSnapshot } from "@/lib/workspace/types";
import { Popover } from "./popover";
import { ThemeToggle } from "./theme-toggle";

const READ_KEY = "gyc-notifications-read";

type Item = { id: string; href: string; title: string; detail: string };

const MAX_MATCH_ALERTS = 5;
const daysUntil = (today: string, date: string) => Math.round((Date.parse(`${date.slice(0, 10)}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);

/**
 * Only three kinds of notification, each shown once (its id includes the date it refers to):
 * deadlines for jobs you saved or started, follow-ups that are due, and genuinely strong new matches.
 */
export function NotificationMenu({ newMatches, closingSoon, today }: { newMatches: AlertCandidate[]; closingSoon: JobSnapshot[]; today: string }) {
  const { applications, marks, alerts } = useWorkspace();
  const items: Item[] = [];

  // 1. Deadlines: saved or in-progress applications whose advert closes within 3 days.
  const watched = new Map<string, JobSnapshot>();
  for (const j of closingSoon) if (marks[j.id] === "saved") watched.set(j.id, j);
  for (const a of applications) if (STAGES.indexOf(a.stage) < STAGES.indexOf("applied")) watched.set(a.jobId, a.job);
  for (const j of watched.values()) {
    if (!j.closesAt) continue;
    const left = daysUntil(today, j.closesAt);
    if (left < 0 || left > 3) continue;
    items.push({ id: `d:${j.id}:${j.closesAt.slice(0, 10)}`, href: `/prepare/${encodeURIComponent(j.id)}`, title: `Closes ${left === 0 ? "today" : `in ${left} day${left === 1 ? "" : "s"}`}: ${j.title}`, detail: `${j.company} · you haven't applied yet` });
  }

  // 2. Follow-ups that are due.
  for (const a of applications) {
    if (alerts.followUpReminders && a.followUpOn && a.followUpOn <= today && !["offer", "rejected"].includes(a.stage)) {
      items.push({ id: `f:${a.id}:${a.followUpOn}`, href: `/applications?open=${encodeURIComponent(a.id)}`, title: `Follow up: ${a.job.title}`, detail: `${a.job.company} · due ${a.followUpOn} · draft ready` });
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
  // 3. New strong matches you haven't already acted on, capped so alerts stay meaningful.
  const fresh = matches.filter((j) => !marks[j.id] && !applications.some((a) => a.jobId === j.id));
  for (const j of fresh.slice(0, MAX_MATCH_ALERTS)) {
    items.push({ id: `m:${j.id}`, href: `/jobs/${encodeURIComponent(j.id)}`, title: `New ${j.score}% match: ${j.title}`, detail: `${j.company} · ${j.place}` });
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
        <p className="px-3 pb-3 text-xs text-slate-500">{alerts.paused ? "Job alerts are paused in Settings." : "You're up to date. We only notify you about strong new matches, deadlines and follow-ups."}</p>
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
        <Link href="/profile" className="block rounded-md px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50">Profile</Link>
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
