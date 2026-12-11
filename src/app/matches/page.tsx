import { redirect } from "next/navigation";

/** "Top Matches" is now part of Discover, which shows the best matches first. Old links still work. */
export default async function MatchesRedirect({ searchParams }: PageProps<"/matches">) {
  const p = await searchParams;
  const view = typeof p.view === "string" ? p.view : "";
  if (view === "new") redirect("/jobs?posted=3&fit=good");
  if (view === "closing") redirect("/jobs?sort=closing_soon&fit=good");
  if (view === "recent") redirect("/jobs?sort=newest&fit=all");
  redirect("/jobs");
}
