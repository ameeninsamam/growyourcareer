import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 text-[11px] font-bold text-white">GYC</span>
          <span className="text-lg font-semibold text-slate-900">Grow Your Career</span>
        </Link>
        <nav className="flex items-center gap-6 text-sm text-slate-600">
          <Link href="/" className="font-medium text-slate-900">
            Jobs
          </Link>
          {/* Future phases — shown disabled so the roadmap is visible but nothing pretends to work. */}
          <span className="hidden cursor-not-allowed text-slate-400 sm:inline" title="Coming in Phase 4">
            My profile
          </span>
          <span className="hidden cursor-not-allowed text-slate-400 sm:inline" title="Coming in Phase 6">
            Resume Studio
          </span>
          <span className="hidden cursor-not-allowed text-slate-400 sm:inline" title="Coming in Phase 8">
            Applications
          </span>
        </nav>
      </div>
    </header>
  );
}
