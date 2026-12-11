import type { Metadata } from "next";
import { connection } from "next/server";
import { OnboardingWizard } from "@/components/onboarding/wizard";
import { countryName } from "@/lib/jobs/labels";
import { extractProfileFromCv } from "@/lib/onboarding/from-cv";
import { getNow, getProfileContext } from "@/lib/workspace/server";

export const metadata: Metadata = { title: "Set up — Grow Your Career" };

/** Guided first-time setup: CV → review what we read → preferences → suggested titles → start. */
export default async function WelcomePage() {
  await connection();
  const [ctx, now] = await Promise.all([getProfileContext(), getNow()]);
  const extracted = extractProfileFromCv(ctx.cvText, now);
  const names = (codes: string[]) => codes.map((c) => countryName(c));
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <OnboardingWizard
        key={ctx.cvText.length /* start over on the review step after a new upload */}
        mode={ctx.mode}
        hasCv={ctx.hasCv}
        extracted={extracted}
        profile={ctx.profile}
        countryLabels={{
          location: ctx.profile.locationCountry ? countryName(ctx.profile.locationCountry) : extracted.locationCountry ? countryName(extracted.locationCountry) : "",
          preferred: names(ctx.profile.preferredCountries),
        }}
      />
    </div>
  );
}
