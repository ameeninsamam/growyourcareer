import type { JobSource } from "./types";
import { adzunaSource } from "./adzuna-source";
import { jobicySource } from "./jobicy-source";
import { employerBoardsSource } from "./employer-boards";
import { joobleSource } from "./jooble-source";
import { sampleSource } from "./sample-source";

/**
 * Live job sources. To add one: create a connector file in this folder,
 * check its terms of use, then add it to this list.
 */
export const LIVE_SOURCES: JobSource[] = [employerBoardsSource, joobleSource, jobicySource, adzunaSource];

/** Fictional jobs used for development, or when every live source is unavailable. */
export const SAMPLE_SOURCE: JobSource = sampleSource;
