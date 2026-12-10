import { NextResponse } from "next/server";
import { createUserClient, getCurrentUser } from "@/lib/auth/user-client";

/** "Download my data": everything we hold about the signed-in user, as a JSON file. */
export async function GET(request: Request) {
  const supabase = await createUserClient();
  const user = supabase ? await getCurrentUser(supabase) : null;
  if (!supabase || !user) return NextResponse.redirect(new URL("/login", request.url));

  await supabase.rpc("log_event", { p_action: "data_exported", p_details: {} });
  const [profile, cvs, log] = await Promise.all([
    supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle(),
    supabase.from("cv_documents").select("file_name, mime_type, size_bytes, created_at, extracted_text").order("created_at"),
    supabase.from("audit_log").select("action, details, created_at").order("created_at"),
  ]);
  if (profile.error || cvs.error || log.error) {
    return NextResponse.json({ error: "Export failed. Please try again." }, { status: 500 });
  }

  const body = {
    exported_at: new Date().toISOString(),
    account: { id: user.id, email: user.email },
    profile: profile.data,
    cvs: cvs.data,
    activity_log: log.data,
    note: "Your original CV files can be downloaded individually from your profile page.",
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="grow-your-career-my-data.json"',
      "Cache-Control": "no-store",
    },
  });
}
