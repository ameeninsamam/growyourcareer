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

export function describeUrl(url: string | undefined): string {
  if (!url) return "missing";
  try {
    const u = new URL(url.trim());
    if (u.protocol !== "https:" && u.hostname !== "localhost") return "invalid (must start with https://)";
    if (u.pathname !== "/" && u.pathname !== "") return `has an extra path "${u.pathname}" (use only https://<project>.supabase.co)`;
    return `ok (${u.hostname})`;
  } catch {
    return "invalid (not a web address)";
  }
}

/** Spaces or line breaks copied by accident are a very common cause of failures. */
export function hasStraySpaces(value: string | undefined): boolean {
  return value !== undefined && value !== value.trim();
}
