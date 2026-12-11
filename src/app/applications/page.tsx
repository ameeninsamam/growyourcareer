import type { Metadata } from "next";
import { ApplicationsBoard } from "@/components/applications/board";
import { PageHeader } from "@/components/ui";
import { getNow, getProfileContext } from "@/lib/workspace/server";

export const metadata: Metadata = { title: "Applications — Grow Your Career" };

export default async function Applications({ searchParams }: PageProps<"/applications">) {
  const [now, ctx, params] = await Promise.all([getNow(), getProfileContext(), searchParams]);
  return (
    <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
      <PageHeader
        title="Applications"
        description="Track every opportunity from first interest to offer. We never submit an application for you: you apply on the employer's site, then record it here."
      />
      <ApplicationsBoard
        today={now.toISOString().slice(0, 10)}
        senderName={ctx.mode === "live" ? ctx.profile.fullName : ""}
        initialOpenId={typeof params.open === "string" ? params.open.slice(0, 100) : null}
      />
    </div>
  );
}
