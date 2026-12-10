import type { MatchResult } from "@/lib/matching/score";
import type { Profile } from "@/lib/profile/profile";
import type { JobSnapshot } from "@/lib/workspace/types";

/**
 * A cover-letter DRAFT from facts we hold. Anything we can't know (why this company,
 * a specific achievement) is a [bracketed prompt] for the user to complete. Nothing is invented.
 */
export function coverLetterDraft(profile: Profile, job: JobSnapshot, match: MatchResult | null): string {
  const name = profile.fullName || "[Your name]";
  const role = profile.headline.split(/[|·,–-]/)[0]?.trim();
  const skills = (match?.matchedSkills ?? []).slice(0, 3).map((s) => (/^[A-Z][a-z]/.test(s.name) ? s.name.charAt(0).toLowerCase() + s.name.slice(1) : s.name));
  const skillLine =
    skills.length >= 2
      ? `My experience covers ${skills.slice(0, -1).join(", ")} and ${skills[skills.length - 1]}, which your advert highlights.`
      : "[Name two or three of your skills that the advert asks for.]";
  const intro = role
    ? `I am writing to apply for the ${job.title} position at ${job.company}. I am currently working as ${/^[aeiou]/i.test(role) ? "an" : "a"} ${role}${profile.yearsExperience ? ` with ${profile.yearsExperience} years of experience` : ""}.`
    : `I am writing to apply for the ${job.title} position at ${job.company}.`;
  return `Dear Hiring Manager,

${intro}

${skillLine} [Add one specific achievement from your CV, with a real result, that shows this.]

[Say in one or two sentences why you want to work at ${job.company} in particular.]

I would welcome the opportunity to discuss how I could contribute to your team. Thank you for considering my application.

Kind regards,
${name}`;
}
