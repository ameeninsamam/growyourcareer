import { AlertTriangle, Check, Minus } from "lucide-react";
import { Badge, BAND_TONE, Meter } from "@/components/ui";
import { BAND_LABELS, type MatchResult } from "@/lib/matching/score";

/** The full, explained match analysis for one job. */
export function MatchAnalysis({ match, compact = false }: { match: MatchResult; compact?: boolean }) {
  const required = match.matchedSkills.filter((s) => s.importance === "required");
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-3xl font-semibold tracking-tight tabular-nums text-slate-900">
          {match.score}
          <span className="text-base font-medium text-slate-400">%</span>
        </p>
        <div>
          <Badge tone={BAND_TONE[match.band]}>{BAND_LABELS[match.band]}</Badge>
          <p className="mt-1 text-xs text-slate-600">{match.recommendation}</p>
        </div>
      </div>

      {match.confidence === "low" && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">
          Low confidence: your profile has few confirmed skills and no CV text, so this estimate is rough. Upload your CV and confirm your skills for a fairer score.
        </p>
      )}

      <div className={compact ? "grid gap-3 sm:grid-cols-2" : "grid gap-4 sm:grid-cols-2"}>
        {match.components.map((c) => (
          <Meter key={c.key} label={c.label} value={c.score} max={c.max} note={c.note} />
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Why you match</h3>
          {match.reasons.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">We found little evidence of a fit in your profile or CV.</p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {match.reasons.map((r) => (
                <li key={r} className="flex gap-2 text-sm text-slate-700">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  {r}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Potential gaps</h3>
          {match.gaps.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">No gaps found against what the advert states.</p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {match.gaps.map((g) => (
                <li key={g} className="flex gap-2 text-sm text-slate-700">
                  <Minus className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  {g}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {match.concerns.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
            <AlertTriangle className="h-3.5 w-3.5" /> Check your eligibility
          </h3>
          <ul className="mt-1.5 space-y-1 text-xs text-amber-900">
            {match.concerns.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      )}

      {!compact && (match.matchedSkills.length > 0 || match.missingRequired.length + match.missingOther.length + match.missingPreferred.length > 0) && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Skills in the advert</h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {match.matchedSkills.map((s) => (
              <Badge key={s.name} tone="good">
                <Check className="h-3 w-3" /> {s.name}
                <span className="font-normal opacity-70">· {s.importance}{s.evidence === "cv" ? " · in CV" : ""}</span>
              </Badge>
            ))}
            {match.missingRequired.map((s) => (
              <Badge key={s} tone="bad">
                {s} <span className="font-normal opacity-70">· required, not found</span>
              </Badge>
            ))}
            {match.missingOther.map((s) => (
              <Badge key={s} tone="neutral">
                {s} <span className="font-normal opacity-70">· not found</span>
              </Badge>
            ))}
            {match.missingPreferred.map((s) => (
              <Badge key={s} tone="neutral">
                {s} <span className="font-normal opacity-70">· preferred, not found</span>
              </Badge>
            ))}
          </div>
          {required.length > 0 && <p className="mt-2 text-[11px] text-slate-500">“Required” means the advert used words like “must” or “required” near that skill.</p>}
        </div>
      )}

      <p className="text-[11px] leading-relaxed text-slate-400">
        This is an estimate of fit based on your profile, your CV and the text of the advert. It is not a prediction of whether you will be
        hired, and it never assumes experience your CV doesn&apos;t show.
      </p>
    </div>
  );
}
