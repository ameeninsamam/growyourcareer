"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  Briefcase,
  ChevronsLeft,
  ChevronsRight,
  FileText,
  KanbanSquare,
  LayoutDashboard,
  Menu,
  MessageSquare,
  PlugZap,
  Search,
  Settings,
  Star,
  User,
  X,
} from "lucide-react";
import { cn } from "@/components/ui";
import { isActive, NAV } from "./nav";

const ICONS = {
  overview: LayoutDashboard,
  discover: Search,
  matches: Star,
  applications: KanbanSquare,
  resume: FileText,
  assistant: MessageSquare,
  sources: PlugZap,
  profile: User,
  settings: Settings,
} as const;

const COLLAPSE_KEY = "gyc-sidebar-collapsed";

function NavLinks({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-0.5" aria-label="Main">
      {NAV.map((item) => {
        const Icon = ICONS[item.icon];
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            title={collapsed ? item.label : undefined}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium",
              active ? "bg-slate-100 text-slate-900" : "text-slate-600 hover:bg-slate-100/70 hover:text-slate-900",
              collapsed && "justify-center px-0",
            )}
          >
            <Icon className={cn("h-4 w-4 shrink-0", active ? "text-indigo-600 dark:text-indigo-400" : "text-slate-400 group-hover:text-slate-600")} strokeWidth={1.75} />
            {!collapsed && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

function Brand({ collapsed }: { collapsed: boolean }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2", collapsed && "justify-center")}>
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-indigo-600 text-white">
        <Briefcase className="h-3.5 w-3.5" strokeWidth={2} />
      </span>
      {!collapsed && <span className="truncate text-sm font-semibold tracking-tight text-slate-900">Grow Your Career</span>}
    </Link>
  );
}

export function AppShell({ topbarRight, children }: { topbarRight: ReactNode; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore a saved preference after hydration
    setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- close the phone menu after navigating
    setMobileOpen(false);
  }, [pathname]);

  const toggle = () => {
    setCollapsed((c) => {
      localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      return !c;
    });
  };

  return (
    <div className="flex min-h-screen">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-slate-200 bg-surface px-3 py-4 md:flex no-print",
          collapsed ? "w-[60px]" : "w-60",
        )}
      >
        <div className="mb-5 px-1">
          <Brand collapsed={collapsed} />
        </div>
        <NavLinks collapsed={collapsed} />
        <div className="mt-auto pt-4">
          <button
            onClick={toggle}
            className={cn("flex h-8 w-full items-center gap-2 rounded-md px-2.5 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-800", collapsed && "justify-center px-0")}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
            {!collapsed && "Collapse"}
          </button>
        </div>
      </aside>

      {/* Phone / tablet menu */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-slate-950/30 backdrop-blur-[1px]" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-surface px-3 py-4 shadow-xl">
            <div className="mb-5 flex items-center justify-between px-1">
              <Brand collapsed={false} />
              <button onClick={() => setMobileOpen(false)} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Close menu">
                <X className="h-4 w-4" />
              </button>
            </div>
            <NavLinks collapsed={false} onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-200 bg-surface/85 px-4 backdrop-blur sm:px-6 no-print">
          <button onClick={() => setMobileOpen(true)} className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 md:hidden" aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <form action="/jobs" method="get" role="search" className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              name="q"
              placeholder="Search jobs, companies, skills…"
              aria-label="Search all jobs"
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </form>
          <div className="ml-auto flex items-center gap-1.5">{topbarRight}</div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-slate-200 px-6 py-4 text-center text-[11px] text-slate-400 no-print">
          Grow Your Career · Early preview · We never apply to jobs or contact anyone without your approval. Match scores are estimates, not
          predictions of hiring decisions.
        </footer>
      </div>
    </div>
  );
}
