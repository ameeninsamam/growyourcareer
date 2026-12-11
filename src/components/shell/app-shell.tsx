"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  Briefcase,
  ChevronsLeft,
  ChevronsRight,
  FileText,
  Home,
  KanbanSquare,
  Menu,
  MessageSquare,
  PlugZap,
  Search,
  Settings,
  User,
  X,
} from "lucide-react";
import { cn } from "@/components/ui";
import { isActive, MORE_NAV, NAV } from "./nav";

const ICONS = {
  home: Home,
  discover: Search,
  applications: KanbanSquare,
  resume: FileText,
  assistant: MessageSquare,
  sources: PlugZap,
  profile: User,
  settings: Settings,
} as const;

type NavItem = { href: string; label: string; icon: keyof typeof ICONS };

const COLLAPSE_KEY = "gyc-sidebar-collapsed";

function NavLinks({ collapsed, onNavigate, items = NAV, label = "Main", small = false }: { collapsed: boolean; onNavigate?: () => void; items?: readonly NavItem[]; label?: string; small?: boolean }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-0.5" aria-label={label}>
      {items.map((item) => {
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
              "group flex items-center gap-2.5 rounded-md px-2.5 font-medium",
              small ? "h-7 text-xs" : "h-9 text-[13px]",
              active ? "bg-slate-100 text-slate-900" : "text-slate-600 hover:bg-slate-100/70 hover:text-slate-900",
              collapsed && "justify-center px-0",
            )}
          >
            <Icon className={cn(small ? "h-3.5 w-3.5 shrink-0" : "h-4 w-4 shrink-0", active ? "text-indigo-600 dark:text-indigo-400" : "text-slate-400 group-hover:text-slate-600")} strokeWidth={1.75} />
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
        <div className="mt-auto space-y-3 pt-4">
          <div>
            {!collapsed && <p className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">More</p>}
            <NavLinks collapsed={collapsed} items={MORE_NAV} label="More" small />
          </div>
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
            <p className="mb-1 mt-6 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">More</p>
            <NavLinks collapsed={false} onNavigate={() => setMobileOpen(false)} items={MORE_NAV} label="More" small />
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
        <footer className="border-t border-slate-200 px-6 py-4 pb-20 text-center text-[11px] text-slate-400 md:pb-4 no-print">
          Grow Your Career · Early preview · We never apply to jobs or contact anyone without your approval. Match scores are estimates, not
          predictions of hiring decisions.
        </footer>
      </div>

      {/* Phone tab bar: the four main destinations, always one tap away */}
      <nav aria-label="Main (phone)" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-slate-200 bg-surface/95 backdrop-blur md:hidden no-print">
        {NAV.map((item) => {
          const Icon = ICONS[item.icon];
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn("flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium", active ? "text-indigo-600 dark:text-indigo-400" : "text-slate-500")}
            >
              <Icon className="h-5 w-5" strokeWidth={1.75} />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
