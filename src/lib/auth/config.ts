import { normaliseSupabaseUrl } from "@/lib/db/diagnose";

/**
 * Settings for user sign-in (Vercel > Settings > Environment Variables):
 *   NEXT_PUBLIC_SUPABASE_URL              https://<project>.supabase.co (falls back to SUPABASE_URL)
 *   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY  the "publishable" key (sb_publishable_...)
 *
 * The publishable key is designed to be public: on its own it can only do what
 * Row Level Security allows a signed-in user to do with their OWN data.
 */
export function getAuthConfig(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url: normaliseSupabaseUrl(url), key: key.trim() };
}

export function isAuthConfigured(): boolean {
  return getAuthConfig() !== null;
}

/** Only allow redirects to pages on this site (stops "open redirect" tricks). */
export function safeNextPath(next: string | null | undefined, fallback = "/profile"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
