import type { JobSource } from "./types";
import { sampleSource } from "./sample-source";

/**
 * The list of connected job sources.
 * Phase 2: add real connectors here (one file each in this folder).
 */
export const JOB_SOURCES: JobSource[] = [sampleSource];
