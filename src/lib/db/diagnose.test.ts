import { describe, expect, it } from "vitest";
import { describeKey, describeUrl, hasStraySpaces } from "./diagnose";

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
    expect(describeUrl("https://abcd.supabase.co/rest/v1")).toMatch(/extra path/);
    expect(describeUrl("abcd.supabase.co")).toMatch(/invalid/);
    expect(describeUrl(undefined)).toBe("missing");
  });
  it("spots stray spaces", () => {
    expect(hasStraySpaces(" sb_secret_x")).toBe(true);
    expect(hasStraySpaces("sb_secret_x")).toBe(false);
  });
  it("never includes the secret in its output", () => {
    expect(describeKey("sb_secret_TOPSECRET")).not.toContain("TOPSECRET");
  });
});
