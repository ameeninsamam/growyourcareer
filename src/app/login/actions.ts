"use server";

import { createUserClient } from "@/lib/auth/user-client";
import { getSiteUrl } from "@/lib/auth/site-url";

export type LoginState = { status: "idle" | "sent" | "error"; message?: string; email?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Emails the user a one-time sign-in link. New users get an account automatically. */
export async function sendSignInLink(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 254) {
    return { status: "error", message: "Please enter a valid email address.", email };
  }
  if (form.get("agree") !== "yes") {
    return { status: "error", message: "Please tick the box to confirm you agree to how we store your data.", email };
  }
  const supabase = await createUserClient();
  if (!supabase) return { status: "error", message: "Sign-in isn't set up on this site yet.", email };

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${await getSiteUrl()}/auth/callback?next=/profile` },
  });
  if (error) {
    const rateLimited = error.status === 429 || /rate limit/i.test(error.message);
    return {
      status: "error",
      email,
      message: rateLimited
        ? "Too many sign-in emails were sent recently. Please wait a few minutes and try again."
        : "We couldn't send the sign-in email. Please check the address and try again.",
    };
  }
  return { status: "sent", email };
}
