import type { Metadata } from "next";
import { ResumeStudio } from "@/components/resume/studio";
import { PageHeader } from "@/components/ui";
import { getProfileContext, getScoredJobs } from "@/lib/workspace/server";

export const metadata: Metadata = { title: "Resume Studio — Grow Your Career" };

export default async function ResumeStudioPage({ searchParams }: PageProps<"/resume">) {
  const params = await searchParams;
  const [ctx, catalogue] = await Promise.all([getProfileContext(), getScoredJobs()]);
  const top = [...catalogue.items]
    .sort((a, b) => b.match.score - a.match.score)
    .slice(0, 15)
    .map(({ job, match }) => ({ id: job.id, label: `${job.title} · ${job.company} (${match.score}%)` }));
  const jobId = typeof params.job === "string" ? params.job.slice(0, 300) : "";
  if (jobId && !top.some((t) => t.id === jobId)) {
    const item = catalogue.items.find((i) => i.job.id === jobId);
    if (item) top.unshift({ id: jobId, label: `${item.job.title} · ${item.job.company} (${item.match.score}%)` });
  }
  const tab = params.tab === "cover" ? "cover" : "changes";
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHeader
        title="Resume Studio"
        description="Tailor your CV for each vacancy. Every suggestion shows the original, the proposed text, the reason and the job requirement behind it. Only changes you approve reach the final CV, and we never invent experience, skills or results."
      />
      <ResumeStudio masterCv={ctx.cvText} hasCv={ctx.hasCv} jobOptions={top} initialJobId={jobId} initialTab={tab} />
    </div>
  );
}
