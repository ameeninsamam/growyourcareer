import "server-only"; // build fails if this file is ever imported into browser code
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { normaliseSupabaseUrl } from "./diagnose";

/**
 * Database connection for SERVER code only.
 *
 * It uses the Supabase *secret* key, which can bypass Row Level Security,
 * so it must never reach the browser. The "server-only" import above makes
 * the build fail if anyone accidentally imports this file into a browser component.
 *
 * Settings (Vercel > Project > Settings > Environment Variables):
 *   SUPABASE_URL         e.g. https://abcd1234.supabase.co
 *   SUPABASE_SECRET_KEY  the "secret" key (starts with sb_secret_)
 */

let client: SupabaseClient | null | undefined;

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
}

/** Returns the server database client, or null when the database is not set up yet. */
export function getServerSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  if (!isDatabaseConfigured()) {
    client = null;
    return client;
  }
  client = createClient(normaliseSupabaseUrl(process.env.SUPABASE_URL!), process.env.SUPABASE_SECRET_KEY!.trim(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return client;
}
