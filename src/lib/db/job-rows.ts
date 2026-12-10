import type { Job, Salary } from "../jobs/types";

/**
 * How a job is stored in the database (snake_case columns, see
 * supabase/migrations/0001_jobs.sql) and how we convert back and forth.
 */
export interface JobRow {
  id: string;
  source_id: string;
  source_name: string;
  source_job_id: string;
  title: string;
  company: string;
  country_code: string | null;
  city: string | null;
  region: string | null;
  remote_type: Job["remoteType"];
  employment_type: Job["employmentType"];
  seniority: Job["seniority"];
  industry: string;
  description: string;
  description_is_excerpt: boolean;
  skills: string[];
  salary: Salary | null;
  posted_at: string;
  expires_at: string | null;
  apply_url: string;
  last_seen_at: string;
}

/** Columns we read back. Listing them avoids fetching anything we do not need. */
export const JOB_COLUMNS =
  "id,source_id,source_name,source_job_id,title,company,country_code,city,region,remote_type,employment_type,seniority,industry,description,description_is_excerpt,skills,salary,posted_at,expires_at,apply_url,last_seen_at";

/** Postgres text cannot contain the NUL character; outside data occasionally does. */
function text(value: string): string {
  return value.replace(/\u0000/g, "");
}

export function jobToRow(job: Job, seenAt: string): JobRow {
  return {
    id: job.id,
    source_id: job.sourceId,
    source_name: job.sourceName,
    source_job_id: job.sourceJobId,
    title: text(job.title),
    company: text(job.company),
    country_code: job.location.countryCode ?? null,
    city: job.location.city ? text(job.location.city) : null,
    region: job.location.region ? text(job.location.region) : null,
    remote_type: job.remoteType,
    employment_type: job.employmentType,
    seniority: job.seniority,
    industry: text(job.industry),
    description: text(job.description),
    description_is_excerpt: job.descriptionIsExcerpt ?? false,
    skills: job.skills.map(text),
    salary: job.salary ?? null,
    posted_at: job.postedAt,
    expires_at: job.expiresAt ?? null,
    apply_url: job.applyUrl,
    last_seen_at: seenAt,
  };
}

export function rowToJob(row: JobRow): Job {
  const location: Job["location"] = {};
  if (row.country_code) location.countryCode = row.country_code;
  if (row.city) location.city = row.city;
  if (row.region) location.region = row.region;

  const job: Job = {
    id: row.id,
    sourceId: row.source_id,
    sourceName: row.source_name,
    sourceJobId: row.source_job_id,
    title: row.title,
    company: row.company,
    location,
    remoteType: row.remote_type,
    employmentType: row.employment_type,
    seniority: row.seniority,
    industry: row.industry,
    description: row.description,
    descriptionIsExcerpt: row.description_is_excerpt,
    skills: row.skills ?? [],
    postedAt: new Date(row.posted_at).toISOString(),
    applyUrl: row.apply_url,
  };
  if (row.salary) job.salary = row.salary;
  if (row.expires_at) job.expiresAt = new Date(row.expires_at).toISOString();
  return job;
}
