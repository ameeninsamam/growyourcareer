import type { Metadata } from "next";
import { SettingsForm } from "@/components/settings/settings-form";
import { PageHeader } from "@/components/ui";
import { formatAgo } from "@/lib/format";
import { getNow, getScoredJobs } from "@/lib/workspace/server";

export const metadata: Metadata = { title: "Settings — Grow Your Career" };

export default async function SettingsPage() {
  const [now, catalogue] = await Promise.all([getNow(), getScoredJobs()]);
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <PageHeader title="Settings" description="Appearance, job search automation, alerts and your data." />
      <SettingsForm lastSearched={catalogue.lastUpdated ? formatAgo(catalogue.lastUpdated, now) : null} dbConnected={catalogue.storage === "database"} />
    </div>
  );
}
