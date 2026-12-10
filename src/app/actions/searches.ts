"use server";

import { getSession } from "@/lib/workspace/server";

export type SavedSearch = { id: string; name: string; query: string };

/** Saved search profiles for signed-in users (demo searches stay in the browser). */
export async function listSearches(): Promise<SavedSearch[]> {
  const session = await getSession();
  if (session.mode !== "live") return [];
  const { data } = await session.supabase.from("search_profiles").select("id, name, filters").order("created_at");
  return (data ?? []).map((r) => ({ id: r.id, name: r.name, query: typeof r.filters?.query === "string" ? r.filters.query : "" }));
}

export async function saveSearch(name: string, query: string): Promise<SavedSearch | null> {
  const session = await getSession();
  if (session.mode !== "live") return null;
  const clean = { name: name.trim().slice(0, 80) || "My search", query: query.startsWith("?") ? query.slice(0, 1000) : "" };
  const { data, error } = await session.supabase.from("search_profiles").insert({ name: clean.name, filters: { query: clean.query } }).select("id").single();
  return error || !data ? null : { id: data.id, ...clean };
}

export async function deleteSearch(id: string): Promise<boolean> {
  const session = await getSession();
  if (session.mode !== "live") return false;
  const { error } = await session.supabase.from("search_profiles").delete().eq("id", id);
  return !error;
}
