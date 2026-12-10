import type { Application } from "@/lib/workspace/types";

/**
 * A polite follow-up email the user can edit and send themselves.
 * Uses only facts from the tracker; anything unknown stays as a [placeholder] for the user to fill in.
 */
export function followUpDraft(app: Application, senderName: string): { subject: string; body: string } {
  const greeting = app.contactName.trim() ? `Dear ${app.contactName.trim()},` : "Dear Hiring Team,";
  const when = app.appliedOn ? ` on ${new Date(app.appliedOn).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}` : "";
  const interviewed = ["interview", "assessment"].includes(app.stage);
  const subject = interviewed ? `Thank you – ${app.job.title}` : `Following up on my application – ${app.job.title}`;
  const body = interviewed
    ? `${greeting}

Thank you for the opportunity to take part in the selection process for the ${app.job.title} role at ${app.job.company}. I enjoyed learning more about the team and the role.

[Add one specific point you discussed, if you wish.]

I remain very interested in the position and would be glad to provide any further information you need.

Kind regards,
${senderName || "[Your name]"}`
    : `${greeting}

I applied for the ${app.job.title} position at ${app.job.company}${when} and wanted to confirm that my application was received.

I remain very interested in the role and would welcome the chance to discuss how my experience could support your team. Please let me know if you need any further information.

Kind regards,
${senderName || "[Your name]"}`;
  return { subject, body };
}
