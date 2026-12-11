import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { CareerInsights } from "@/components/profile/career-insights";
import { Badge, buttonClass, Card, DemoBadge } from "@/components/ui";
import { buildInsights } from "@/lib/insights/insights";
import { countryName } from "@/lib/jobs/labels";
import { CAREER_LEVELS } from "@/lib/profile/profile";
import { DEMO_PROFILE } from "@/lib/workspace/demo";
import { getProfileContext, getScoredJobs } from "@/lib/workspace/server";
import { isAuthConfigured } from "@/lib/auth/config";
import { createUserClient, getCurrentUser } from "@/lib/auth/user-client";
import { formatAgo, formatDate } from "@/lib/format";
import { profileCompleteness, rowToProfile } from "@/lib/profile/profile";
import { detectSkills } from "@/lib/talent/skills";
import { addConfirmedSkills, deleteCv, signOut } from "./actions";
import { CvUploadForm, DeleteAccountForm, ProfileForm } from "./forms";

export const metadata: Metadata = { title: "My profile — Grow Your Career" };

type CvRow = { id: string; file_name: string; mime_type: string; size_bytes: number; created_at: string; extracted_text: string | null };
type LogRow = { action: string; created_at: string };

const ACTION_LABELS: Record<string, string> = {
  signed_in: "Signed in",
  profile_saved: "Profile saved",
  skills_confirmed: "Skills added from CV",
  cv_uploaded: "CV uploaded",
  cv_deleted: "CV deleted",
  data_exported: "Data downloaded",
};

function formatSize(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

async function Insights() {
  const [catalogue, ctx] = await Promise.all([getScoredJobs(), getProfileContext()]);
  const insights = buildInsights(catalogue.items, ctx.profile.skills, ctx.cvText);
  return (
    <details className="group">
      <summary className="cursor-pointer list-none rounded-xl border border-slate-200 bg-surface px-5 py-4 text-sm font-semibold text-slate-900 shadow-sm group-open:mb-3 hover:bg-slate-50">
        Career insights <span className="font-normal text-slate-500">· in-demand skills, common gaps, where your matches are, salary benchmarks</span>
      </summary>
      <CareerInsights insights={insights} />
    </details>
  );
}

/** Visitors who aren't signed in see the DEMO candidate's profile, read-only. */
function DemoProfile() {
  const p = DEMO_PROFILE;
  const rows: [string, string][] = [
    ["Headline", p.headline],
    ["Location", `${p.locationCity}, ${countryName(p.locationCountry)}`],
    ["Experience", `${p.yearsExperience} years · ${p.seniority ? CAREER_LEVELS[p.seniority] : ""}`],
    ["Target titles", p.targetTitles.join(", ")],
    ["Preferred countries", p.preferredCountries.map(countryName).join(", ")],
    ["Skills", p.skills.join(", ")],
    ["Certifications", p.certifications.join(", ")],
  ];
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold text-slate-900">Profile</h1>
            <DemoBadge />
          </div>
          <p className="mt-1 text-sm text-slate-600">The fictional DEMO candidate every score is compared with. Sign in to build your own from your CV.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/welcome" className={buttonClass("secondary", "sm")}>
            Try the guided setup
          </Link>
          <Link href="/login" className={buttonClass("primary", "sm")}>
            Sign in
          </Link>
        </div>
      </div>
      <Card className="p-5">
        <dl className="divide-y divide-slate-100 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="grid gap-1 py-2.5 sm:grid-cols-[180px_1fr]">
              <dt className="text-slate-500">{k}</dt>
              <dd className="text-slate-800">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <Insights />
    </div>
  );
}

export default async function ProfilePage() {
  await connection(); // always check the login on every visit, never serve a saved copy
  if (!isAuthConfigured()) return <DemoProfile />;
  const supabase = await createUserClient();
  const user = supabase ? await getCurrentUser(supabase) : null;
  if (!supabase || !user) return <DemoProfile />;

  const [profileRes, cvsRes, logRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle(),
    supabase.from("cv_documents").select("id, file_name, mime_type, size_bytes, created_at, extracted_text").order("created_at", { ascending: false }),
    supabase.from("audit_log").select("action, created_at").order("created_at", { ascending: false }).limit(8),
  ]);

  if (profileRes.error || cvsRes.error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <Card className="p-6 text-sm text-slate-700">
          <h1 className="text-lg font-semibold text-slate-900">Your profile can&apos;t be loaded right now</h1>
          <p className="mt-2">Please try again in a minute. (Site owner: check that the Phase 4 database setup has been run; see /api/status.)</p>
        </Card>
      </div>
    );
  }

  const profile = rowToProfile(profileRes.data);
  const cvs = (cvsRes.data ?? []) as CvRow[];
  const log = (logRes.data ?? []) as LogRow[];
  const latest = cvs[0];
  const have = new Set(profile.skills.map((s) => s.toLowerCase()));
  const suggested = latest?.extracted_text ? detectSkills(latest.extracted_text).filter((s) => !have.has(s.toLowerCase())) : [];
  const completeness = profileCompleteness(profile);
  const now = new Date();

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Profile</h1>
          <p className="mt-1 text-sm text-slate-600">
            Signed in as <strong>{user.email}</strong>. Only you can see this page and your CVs.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/welcome" className={buttonClass("secondary", "sm")}>
            Guided setup
          </Link>
          <form action={signOut}>
            <button className={buttonClass("ghost", "sm")}>Sign out</button>
          </form>
        </div>
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm font-medium text-slate-700">Profile {completeness.percent}% complete</p>
          {completeness.percent === 100 ? <Badge tone="good">Ready for job matching</Badge> : null}
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-indigo-600" style={{ width: `${completeness.percent}%` }} />
        </div>
        {completeness.missing.length > 0 && <p className="mt-2 text-xs text-slate-500">Still to add: {completeness.missing.join(", ")}.</p>}
      </Card>

      {/* ---------------------------------------------------------------- CVs */}
      <Card className="p-5">
        <h2 className="text-lg font-semibold text-slate-900">1. Your CV</h2>
        <p className="mt-1 text-sm text-slate-600">
          Upload your CV and we&apos;ll read it to suggest skills for your profile. Nothing is added until you confirm it.
        </p>
        <div className="mt-4">
          <CvUploadForm />
        </div>

        {cvs.length > 0 && (
          <ul className="mt-6 divide-y divide-slate-100 rounded-lg border border-slate-200">
            {cvs.map((cv, i) => (
              <li key={cv.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-800">
                    {cv.file_name} {i === 0 && <Badge tone="accent">Latest</Badge>}
                  </p>
                  <p className="text-xs text-slate-500">
                    {cv.mime_type === "application/pdf" ? "PDF" : "Word"} · {formatSize(cv.size_bytes)} · uploaded {formatDate(cv.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <a href={`/profile/cv/${cv.id}`} className="text-indigo-600 hover:underline">
                    Download
                  </a>
                  <form action={deleteCv}>
                    <input type="hidden" name="id" value={cv.id} />
                    <button className="text-red-600 hover:underline">Delete</button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}

        {latest?.extracted_text && (
          <details className="mt-4 rounded-lg bg-slate-50 p-3 text-sm">
            <summary className="cursor-pointer font-medium text-slate-700">See the text we read from your latest CV</summary>
            <p className="mt-2 text-xs text-slate-500">
              If important parts are missing or jumbled (common with tables and two-column layouts), skill suggestions may be incomplete.
            </p>
            <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap font-sans text-xs text-slate-700">{latest.extracted_text}</pre>
          </details>
        )}
      </Card>

      {/* ------------------------------------------------------------- skills */}
      {latest && (
        <Card className="p-5">
          <h2 className="text-lg font-semibold text-slate-900">2. Skills found in your CV</h2>
          {suggested.length === 0 ? (
            <p className="mt-1 text-sm text-slate-600">
              {latest.extracted_text
                ? "No new skills to suggest: everything we recognised is already in your profile. You can type others in the form below."
                : "We couldn't read text from this CV, so there are no suggestions."}
            </p>
          ) : (
            <form action={addConfirmedSkills} className="mt-2">
              <p className="text-sm text-slate-600">
                These skill names appear in your CV. <strong>Tick only the ones you genuinely have</strong>; we never add
                skills to your profile without your confirmation.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {suggested.map((skill) => (
                  <label key={skill} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-surface px-3 py-1 text-sm text-slate-700 has-[:checked]:border-indigo-400 has-[:checked]:bg-indigo-50">
                    <input type="checkbox" name="skill" value={skill} className="h-3.5 w-3.5 rounded border-slate-300" />
                    {skill}
                  </label>
                ))}
              </div>
              <button className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500">
                Add ticked skills to my profile
              </button>
            </form>
          )}
        </Card>
      )}

      {/* ------------------------------------------------------------ profile */}
      <Card className="p-5">
        <h2 className="text-lg font-semibold text-slate-900">{latest ? "3." : "2."} Profile details</h2>
        <p className="mt-1 mb-5 text-sm text-slate-600">
          Used to match you with jobs. Everything here comes from you; we never invent qualifications or experience.
        </p>
        <ProfileForm
          profile={profile}
          countryLabel={profile.locationCountry ? countryName(profile.locationCountry) : ""}
          preferredLabels={profile.preferredCountries.map(countryName)}
        />
      </Card>

      {/* --------------------------------------------------------------- data */}
      <Insights />

      <Card className="p-5">
        <h2 id="your-data" className="scroll-mt-20 text-lg font-semibold text-slate-900">Your data</h2>
        <div className="mt-3 grid gap-6 sm:grid-cols-2">
          <div>
            <h3 className="text-sm font-medium text-slate-700">Recent activity</h3>
            {log.length === 0 ? (
              <p className="mt-1 text-sm text-slate-500">No activity yet.</p>
            ) : (
              <ul className="mt-1 space-y-1 text-sm text-slate-600">
                {log.map((entry, i) => (
                  <li key={i}>
                    {ACTION_LABELS[entry.action] ?? entry.action} <span className="text-slate-400">· {formatAgo(entry.created_at, now)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h3 className="text-sm font-medium text-slate-700">Download a copy</h3>
            <p className="mt-1 text-sm text-slate-600">Everything we store about you, in one file.</p>
            <a href="/profile/export" className="mt-2 inline-block text-sm font-medium text-indigo-600 hover:underline">
              Download my data (JSON)
            </a>
          </div>
        </div>
        <details className="mt-6 rounded-lg border border-red-200 p-4">
          <summary className="cursor-pointer text-sm font-medium text-red-700">Delete my account</summary>
          <div className="mt-3">
            <DeleteAccountForm />
          </div>
        </details>
      </Card>

      <p className="text-center text-xs text-slate-400">
        <Link href="/" className="hover:underline">
          ← Back to jobs
        </Link>
      </p>
    </div>
  );
}
