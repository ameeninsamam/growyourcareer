/**
 * Describes the database settings WITHOUT revealing them, for the /api/status page.
 * Only the kind of key is reported, never the key itself.
 */

export type KeyKind =
  | "missing"
  | "secret (correct)"
  | "publishable (wrong key: use the SECRET key)"
  | "legacy service_role (works)"
  | "legacy anon (wrong key: use the SECRET key)"
  | "unrecognised (check for extra spaces or a partial copy)";

export function describeKey(key: string | undefined): KeyKind {
  if (!key) return "missing";
  const k = key.trim();
  if (k.startsWith("sb_secret_")) return "secret (correct)";
  if (k.startsWith("sb_publishable_")) return "publishable (wrong key: use the SECRET key)";
  if (k.startsWith("eyJ")) {
    try {
      const payload = JSON.parse(Buffer.from(k.split(".")[1] ?? "", "base64url").toString("utf8"));
      if (payload.role === "service_role") return "legacy service_role (works)";
      if (payload.role === "anon") return "legacy anon (wrong key: use the SECRET key)";
    } catch {
      /* fall through */
    }
  }
  return "unrecognised (check for extra spaces or a partial copy)";
}

/**
 * Supabase's dashboard often shows the address as https://<project>.supabase.co/rest/v1/.
 * The library adds "/rest/v1" itself, so we remove it (and spaces/trailing slashes) if pasted.
 */
export function normaliseSupabaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, "").replace(/\/rest\/v1$/i, "").replace(/\/+$/, "");
}

export function describeUrl(url: string | undefined): string {
  if (!url) return "missing";
  try {
    const cleaned = normaliseSupabaseUrl(url);
    const u = new URL(cleaned);
    if (u.protocol !== "https:" && u.hostname !== "localhost") return "invalid (must start with https://)";
    if (u.pathname !== "/" && u.pathname !== "") return `has an extra path "${u.pathname}" (use only https://<project>.supabase.co)`;
    const fixed = cleaned !== url ? " (extra '/rest/v1/' or spaces removed automatically)" : "";
    return `ok (${u.hostname})${fixed}`;
  } catch {
    return "invalid (not a web address)";
  }
}

/** Spaces or line breaks copied by accident are a very common cause of failures. */
export function hasStraySpaces(value: string | undefined): boolean {
  return value !== undefined && value !== value.trim();
}

/** For the sign-in key, which should be the PUBLISHABLE one (the opposite of the database key). */
export function describePublishableKey(key: string | undefined): string {
  if (!key) return "missing (sign-in is switched off)";
  const k = key.trim();
  if (k.startsWith("sb_publishable_")) return "publishable (correct)";
  if (k.startsWith("sb_secret_")) return "SECRET key (wrong and unsafe: replace it with the PUBLISHABLE key now)";
  const kind = describeKey(k);
  if (kind.startsWith("legacy anon")) return "legacy anon (works)";
  if (kind.startsWith("legacy service_role")) return "legacy service_role (wrong and unsafe: use the PUBLISHABLE key)";
  return "unrecognised (check for extra spaces or a partial copy)";
}
