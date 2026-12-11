import type { Stage } from "./types";

/**
 * Automatic follow-up reminders, so the user never has to type a date:
 * a week after applying, two days after an interview (thank-you / next steps),
 * five days after an assessment. A date the user set themselves is never overwritten,
 * unless it has already passed.
 */
const DAYS_AFTER: Partial<Record<Stage, number>> = { applied: 7, assessment: 5, interview: 2 };

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function autoFollowUp(input: { from: Stage; to: Stage; current: string | null; today: string; requested?: string | null }): string | null | undefined {
  if (input.requested !== undefined) return undefined; // the user chose a date in the same change
  if (input.from === input.to) return undefined;
  if (input.to === "offer" || input.to === "rejected") return null; // nothing left to chase
  const days = DAYS_AFTER[input.to];
  if (days === undefined) return undefined;
  if (input.current && input.current >= input.today) return undefined; // keep a future date the user set
  return addDays(input.today, days);
}
