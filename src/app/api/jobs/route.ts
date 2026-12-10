import { filterJobs, parseFilters } from "@/lib/jobs/filters";
import { getJobCatalogue } from "@/lib/jobs/service";

/**
 * GET /api/jobs?q=audit&country=AE
 *
 * The same search as the dashboard, returned as JSON. The future AI assistant
 * (and a mobile app, if we build one) will use endpoints like this one.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const filters = parseFilters(Object.fromEntries(url.searchParams));
  const catalogue = await getJobCatalogue();
  const jobs = filterJobs(catalogue.jobs, filters);

  return Response.json({
    count: jobs.length,
    storage: catalogue.storage,
    lastUpdated: catalogue.lastUpdated ?? null,
    filters,
    sources: catalogue.sources,
    jobs,
  });
}
