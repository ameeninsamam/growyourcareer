import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getAuthConfig } from "./config";

/**
 * A database connection that acts AS THE SIGNED-IN USER (using their login
 * cookie). Row Level Security therefore limits it to that user's own data.
 * Returns null when sign-in has not been set up yet.
 */
export async function createUserClient(): Promise<SupabaseClient | null> {
  const config = getAuthConfig();
  if (!config) return null;
  const cookieStore = await cookies();
  return createServerClient(config.url, config.key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Pages can't change cookies; the proxy (src/proxy.ts) refreshes the login instead.
        }
      },
    },
  });
}

export type CurrentUser = { id: string; email: string | null };

/** The signed-in user (checked with Supabase, not just trusted from the cookie), or null. */
export async function getCurrentUser(client?: SupabaseClient | null): Promise<CurrentUser | null> {
  const supabase = client ?? (await createUserClient());
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  const email = typeof data.claims.email === "string" ? data.claims.email : null;
  return { id: data.claims.sub, email };
}
