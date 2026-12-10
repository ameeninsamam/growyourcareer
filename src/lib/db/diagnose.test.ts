import { describe, expect, it } from "vitest";
import { describePublishableKey, describeKey, describeUrl, hasStraySpaces, normaliseSupabaseUrl } from "./diagnose";

const jwt = (role: string) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.sig`;

describe("setup diagnosis (never reveals values)", () => {
  it("recognises the kind of key", () => {
    expect(describeKey(undefined)).toBe("missing");
    expect(describeKey("sb_secret_abc123")).toBe("secret (correct)");
    expect(describeKey("sb_publishable_abc")).toMatch(/wrong key/);
    expect(describeKey(jwt("service_role"))).toMatch(/works/);
    expect(describeKey(jwt("anon"))).toMatch(/wrong key/);
    expect(describeKey("abc")).toMatch(/unrecognised/);
  });
  it("checks the project URL", () => {
    expect(describeUrl("https://abcd.supabase.co")).toBe("ok (abcd.supabase.co)");
    expect(describeUrl("https://abcd.supabase.co/rest/v1/")).toMatch(/^ok \(abcd\.supabase\.co\) \(extra/);
    expect(describeUrl("https://abcd.supabase.co/something")).toMatch(/extra path/);
    expect(describeUrl("abcd.supabase.co")).toMatch(/invalid/);
    expect(describeUrl(undefined)).toBe("missing");
  });
  it("repairs the common copy mistakes in the project URL", () => {
    for (const pasted of ["https://abcd.supabase.co/rest/v1/", "https://abcd.supabase.co/rest/v1", " https://abcd.supabase.co/ ", "https://abcd.supabase.co"]) {
      expect(normaliseSupabaseUrl(pasted)).toBe("https://abcd.supabase.co");
    }
  });
  it("spots stray spaces", () => {
    expect(hasStraySpaces(" sb_secret_x")).toBe(true);
    expect(hasStraySpaces("sb_secret_x")).toBe(false);
  });
  it("never includes the secret in its output", () => {
    expect(describeKey("sb_secret_TOPSECRET")).not.toContain("TOPSECRET");
  });
});

describe("describePublishableKey", () => {
  it("accepts the publishable key and flags dangerous mix-ups", () => {
    expect(describePublishableKey(undefined)).toMatch(/^missing/);
    expect(describePublishableKey(" sb_publishable_abc ")).toBe("publishable (correct)");
    expect(describePublishableKey("sb_secret_abc")).toMatch(/^SECRET key/);
    expect(describePublishableKey("nonsense")).toMatch(/^unrecognised/);
  });
});
