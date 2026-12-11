import type { Metadata } from "next";
import Link from "next/link";
import { PrepareFlow } from "@/components/prepare/prepare-flow";
import { getProfileContext, getScoredJob } from "@/lib/workspace/server";
import { snapshotOf } from "@/lib/workspace/snapshot";

export const metadata: Metadata = { title: "Prepare my application — Grow Your Career" };

/** One action: tailored CV + cover letter + checks, saved against the vacancy, ready for review. */
export default async function PreparePage({ params }: PageProps<"/prepare/[id]">) {
  const { id } = await params;
  const jobId = decodeURIComponent(id).slice(0, 300);
  const [item, ctx] = await Promise.all([getScoredJob(jobId), getProfileContext()]);
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <Link href={item ? `/jobs/${encodeURIComponent(jobId)}` : "/applications"} className="text-sm text-slate-500 hover:text-slate-900">
        ← {item ? "Back to the job" : "Applications"}
      </Link>
      <PrepareFlow jobId={jobId} listedJob={item ? snapshotOf(item.job, item.match) : null} hasCv={ctx.hasCv} demo={ctx.mode === "demo"} />
    </div>
  );
}
