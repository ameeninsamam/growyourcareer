/** Shown briefly while a page loads its job data. */
export function LoadingSkeleton() {
  return (
    <div className="mx-auto max-w-7xl animate-pulse px-4 py-8 sm:px-6" aria-busy="true" aria-label="Loading">
      <div className="h-7 w-48 rounded bg-slate-200" />
      <div className="mt-3 h-4 w-80 rounded bg-slate-200" />
      <div className="mt-8 space-y-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-36 rounded-xl bg-slate-200" />
        ))}
      </div>
    </div>
  );
}
