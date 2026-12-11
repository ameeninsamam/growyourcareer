import type { Job } from "../types";

/**
 * A "connector" is a small module that knows how to get jobs from ONE place
 * (an official job API, an RSS feed, a company's public job board, ...).
 *
 * To add a new source in Phase 2 you create one new file that implements this
 * interface and register it in ./index.ts. Nothing else in the app changes.
 */
export interface JobSource {
  /** Short, unique, lowercase id. Becomes part of every Job.id. */
  id: string;
  /** Human-readable name shown in the UI. */
  name: string;
  /** The source's own website, linked in attributions. */
  homepage?: string;
  /**
   * How we are allowed to use this source. Recorded for every connector so we
   * never add one without checking its terms first.
   */
  licence: {
    kind: "sample" | "official_api" | "public_feed" | "employer_board";
    termsUrl?: string;
    notes: string;
  };
  /** Whether this source is switched on (e.g. it has the API key it needs). */
  isEnabled(): boolean;
  /** Fetch the current vacancies from this source, already in our Job shape. */
  fetchJobs(): Promise<Job[]>;
  /** Optional one-line summary of the last fetch (e.g. which employer boards answered), saved in the import log. */
  lastImportNote?(): string | undefined;
}
