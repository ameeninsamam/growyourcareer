import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui";
import { isAuthConfigured } from "@/lib/auth/config";
import { getCurrentUser } from "@/lib/auth/user-client";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in — Grow Your Career" };

const ERRORS: Record<string, string> = {
  link: "That sign-in link didn't work. It may have expired, been used already, or been opened in a different browser. Please request a new one.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  const configured = isAuthConfigured();
  if (configured && (await getCurrentUser())) redirect("/profile");
  const errorMessage = typeof error === "string" ? ERRORS[error] : undefined;

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <Card className="p-6">
        <h1 className="text-xl font-semibold text-slate-900">Sign in to Grow Your Career</h1>
        <p className="mt-1 text-sm text-slate-600">Create your private profile and upload your CV.</p>
        {errorMessage && (
          <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800 ring-1 ring-amber-200" role="alert">
            {errorMessage}
          </p>
        )}
        <div className="mt-6">
          {configured ? (
            <LoginForm />
          ) : (
            <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-700">
              Sign-in isn&apos;t switched on for this site yet. (Site owner: add the Supabase publishable key in
              Vercel; see the README.)
            </p>
          )}
        </div>
      </Card>
    </div>
  );
}
