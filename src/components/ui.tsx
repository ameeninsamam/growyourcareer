import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import type { MatchBand } from "@/lib/matching/score";

/**
 * Small reusable building blocks (in the style of shadcn/ui) so every page looks consistent.
 * Colours come from the theme, so they also work in dark mode.
 */

export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-indigo-600 text-white shadow-sm hover:bg-indigo-500 focus-visible:outline-indigo-600",
  secondary: "border border-slate-200 bg-surface text-slate-800 shadow-sm hover:bg-slate-50",
  ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  danger: "bg-red-600 text-white shadow-sm hover:bg-red-500",
};
const SIZES: Record<Size, string> = { sm: "h-8 px-3 text-xs gap-1.5", md: "h-9 px-4 text-sm gap-2", lg: "h-11 px-5 text-[15px] gap-2" };

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra = "") {
  return cn(
    "inline-flex items-center justify-center whitespace-nowrap rounded-lg font-medium focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50",
    VARIANTS[variant],
    SIZES[size],
    extra,
  );
}

export function Button({ variant = "primary", size = "md", className = "", ...props }: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({ variant = "primary", size = "md", className = "", ...props }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-xl border border-slate-200 bg-surface shadow-[0_1px_2px_rgba(15,23,42,0.04)]", className)}>{children}</div>;
}

export function CardHeader({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}

type Tone = "neutral" | "accent" | "warn" | "good" | "bad" | "demo";
const TONES: Record<Tone, string> = {
  neutral: "bg-slate-100 text-slate-700 ring-slate-200",
  accent: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  warn: "bg-amber-50 text-amber-800 ring-amber-200",
  good: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  bad: "bg-red-50 text-red-700 ring-red-200",
  demo: "bg-amber-50 text-amber-800 ring-amber-200 font-semibold tracking-wide",
};

export function Badge({ children, tone = "neutral", className = "" }: { children: ReactNode; tone?: Tone; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset", TONES[tone], className)}>
      {children}
    </span>
  );
}

export function DemoBadge() {
  return <Badge tone="demo">DEMO</Badge>;
}

export function StatTile({ label, value, hint, href }: { label: string; value: string | number; hint?: string; href?: string }) {
  const body = (
    <>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-slate-900">{value}</p>
      {hint && <p className="mt-1 truncate text-xs text-slate-400">{hint}</p>}
    </>
  );
  return href ? (
    <Link href={href} className="block rounded-xl border border-slate-200 bg-surface p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-slate-300">
      {body}
    </Link>
  ) : (
    <Card className="p-4">{body}</Card>
  );
}

export const BAND_TONE: Record<MatchBand, Tone> = { strong: "good", potential: "accent", gap: "warn", unsuitable: "neutral" };
const BAND_BAR: Record<MatchBand, string> = {
  strong: "bg-emerald-600",
  potential: "bg-indigo-600",
  gap: "bg-amber-600",
  unsuitable: "bg-slate-500",
};
const BAND_TEXT: Record<MatchBand, string> = { strong: "Strong", potential: "Potential", gap: "Gap", unsuitable: "Low fit" };

/** The match score: a number, a short label and a thin bar (never colour alone). */
export function ScorePill({ score, band, size = "md" }: { score: number; band: MatchBand; size?: "sm" | "md" }) {
  return (
    <div className={cn("inline-flex flex-col items-end", size === "sm" ? "w-14" : "w-16")} title={`Estimated match: ${score} out of 100`}>
      <span className={cn("font-semibold tabular-nums text-slate-900", size === "sm" ? "text-sm" : "text-lg leading-6")}>
        {score}
        <span className="text-[10px] font-medium text-slate-400">%</span>
      </span>
      <span className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-100">
        <span className={cn("block h-full rounded-full", BAND_BAR[band])} style={{ width: `${score}%` }} />
      </span>
      <span className="mt-1 text-[10px] font-medium text-slate-500">{BAND_TEXT[band]}</span>
    </div>
  );
}

/** A labelled horizontal meter (score out of max). */
export function Meter({ label, value, max, note }: { label: string; value: number; max: number; note?: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="tabular-nums text-slate-500">
          <span className="font-semibold text-slate-900">{Number.isInteger(value) ? value : value.toFixed(1)}</span> / {max}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100" role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
        <div className="h-full rounded-full bg-indigo-500" style={{ width: `${pct}%` }} />
      </div>
      {note && <p className="mt-1 text-[11px] text-slate-500">{note}</p>}
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-surface px-6 py-10 text-center">
      <p className="text-sm font-medium text-slate-900">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-md text-sm text-slate-500">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Notice({ tone = "warn", children }: { tone?: "warn" | "info" | "good" | "bad"; children: ReactNode }) {
  const styles = {
    warn: "border-amber-200 bg-amber-50 text-amber-900",
    info: "border-indigo-200 bg-indigo-50 text-indigo-900",
    good: "border-emerald-200 bg-emerald-50 text-emerald-800",
    bad: "border-red-200 bg-red-50 text-red-800",
  };
  return <div className={cn("rounded-lg border px-4 py-3 text-sm", styles[tone])}>{children}</div>;
}

export const inputClass =
  "block w-full rounded-lg border border-slate-300 bg-surface px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20";
