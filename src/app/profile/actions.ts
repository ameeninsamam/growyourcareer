"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { createUserClient, getCurrentUser } from "@/lib/auth/user-client";
import { extractCvText } from "@/lib/cv/extract";
import { CV_MIME, MAX_CV_BYTES, MAX_CVS_PER_USER, detectCvFileType, safeDisplayName } from "@/lib/cv/file-type";
import { getServerSupabase } from "@/lib/db/supabase-server";
import { parseProfileForm, profileToRow, rowToProfile } from "@/lib/profile/profile";
import { SKILLS } from "@/lib/talent/skills";

/**
 * Everything a signed-in user can change. Each action checks who is signed in
 * and uses THEIR database connection, so Row Level Security also blocks any
 * attempt to touch someone else's data.
 */

async function requireUser() {
  const supabase = await createUserClient();
  const user = supabase ? await getCurrentUser(supabase) : null;
  if (!supabase || !user) redirect("/login");
  return { supabase, user };
}

export type FormState = {
  status: "idle" | "saved" | "error";
  message?: string;
  errors?: Record<string, string>;
  /** What the user typed, so a form with mistakes can be shown again without losing it. */
  values?: Record<string, string>;
};

// ------------------------------------------------------------------ profile
export async function saveProfile(_prev: FormState, form: FormData): Promise<FormState> {
  const { supabase, user } = await requireUser();
  const parsed = parseProfileForm(form);
  const values: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string" && !k.startsWith("$")) values[k] = v;
  if (!parsed.ok) return { status: "error", message: "Please fix the highlighted fields.", errors: parsed.errors, values };

  const { error } = await supabase
    .from("profiles")
    .upsert({ user_id: user.id, ...profileToRow(parsed.profile), updated_at: new Date().toISOString() });
  if (error) return { status: "error", message: "Your profile couldn't be saved. Please try again.", values };

  await supabase.rpc("log_event", { p_action: "profile_saved", p_details: {} });
  refresh();
  return { status: "saved", message: "Profile saved." };
}

/** Adds skills the user ticked from the "found in your CV" list. Only dictionary skills are accepted. */
export async function addConfirmedSkills(form: FormData): Promise<void> {
  const { supabase, user } = await requireUser();
  const known = new Set(SKILLS.map((s) => s.name));
  const picked = form.getAll("skill").map(String).filter((s) => known.has(s));
  if (picked.length === 0) return;

  const { data } = await supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle();
  const profile = rowToProfile(data);
  const merged = [...profile.skills];
  for (const s of picked) if (!merged.some((m) => m.toLowerCase() === s.toLowerCase())) merged.push(s);

  const { error } = await supabase
    .from("profiles")
    .upsert({ user_id: user.id, ...profileToRow({ ...profile, skills: merged.slice(0, 200) }), updated_at: new Date().toISOString() });
  if (!error) await supabase.rpc("log_event", { p_action: "skills_confirmed", p_details: { count: picked.length } });
  refresh();
}

// ----------------------------------------------------------------------- CVs
export async function uploadCv(_prev: FormState, form: FormData): Promise<FormState> {
  const { supabase, user } = await requireUser();

  if (form.get("ownCv") !== "yes") {
    return { status: "error", message: "Please confirm this is your own CV." };
  }
  const file = form.get("cv");
  if (!(file instanceof File) || file.size === 0) return { status: "error", message: "Please choose a file." };
  if (file.size > MAX_CV_BYTES) return { status: "error", message: "That file is larger than 4 MB. Please upload a smaller copy." };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectCvFileType(bytes, file.name);
  if (!type) {
    return {
      status: "error",
      message: "Please upload a PDF (.pdf) or Word (.docx) file. Older .doc files: open in Word and “Save as” .docx.",
    };
  }

  const { count } = await supabase.from("cv_documents").select("id", { count: "exact", head: true });
  if ((count ?? 0) >= MAX_CVS_PER_USER) {
    return { status: "error", message: `You can keep up to ${MAX_CVS_PER_USER} CVs. Please delete an old one first.` };
  }

  const extracted = await extractCvText(bytes, type);
  if (!extracted.ok) return { status: "error", message: extracted.reason };

  const path = `${user.id}/${randomUUID()}.${type}`;
  const upload = await supabase.storage.from("cvs").upload(path, bytes, { contentType: CV_MIME[type], upsert: false });
  if (upload.error) return { status: "error", message: "The upload failed. Please try again." };

  const { error } = await supabase.from("cv_documents").insert({
    user_id: user.id,
    storage_path: path,
    file_name: safeDisplayName(file.name),
    mime_type: CV_MIME[type],
    size_bytes: file.size,
    extracted_text: extracted.text,
  });
  if (error) {
    await supabase.storage.from("cvs").remove([path]); // don't leave an orphan file behind
    return { status: "error", message: "The upload failed. Please try again." };
  }

  await supabase.rpc("log_event", { p_action: "cv_uploaded", p_details: { type, size_bytes: file.size } });
  refresh();
  const words = extracted.text.split(/\s+/).filter(Boolean).length;
  if (words < 50) {
    return {
      status: "saved",
      message:
        "Uploaded, but we could read very little text from it. If it is a scanned image, upload a version saved directly from Word or Google Docs instead.",
    };
  }
  return { status: "saved", message: "CV uploaded. Check the skills we found below." };
}

export async function deleteCv(form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  const id = String(form.get("id") ?? "");
  const { data: doc } = await supabase.from("cv_documents").select("id, storage_path").eq("id", id).maybeSingle();
  if (!doc) return;
  await supabase.storage.from("cvs").remove([doc.storage_path]);
  await supabase.from("cv_documents").delete().eq("id", doc.id);
  await supabase.rpc("log_event", { p_action: "cv_deleted", p_details: {} });
  refresh();
}

// ------------------------------------------------------------------ account
export async function signOut(): Promise<void> {
  const supabase = await createUserClient();
  if (supabase) await supabase.auth.signOut();
  redirect("/");
}

/** Permanently deletes the account, profile, CV files and activity log. */
export async function deleteAccount(_prev: FormState, form: FormData): Promise<FormState> {
  const { supabase, user } = await requireUser();
  if (String(form.get("confirm") ?? "").trim() !== "DELETE") {
    return { status: "error", message: "Type DELETE in capital letters to confirm." };
  }
  const admin = getServerSupabase();
  if (!admin) return { status: "error", message: "Deletion isn't available right now. Please try again later." };

  // 1. Remove every file in the user's private folder (including any left over).
  const { data: files, error: listError } = await admin.storage.from("cvs").list(user.id, { limit: 1000 });
  if (listError) return { status: "error", message: "We couldn't delete your files. Nothing was deleted; please try again." };
  if (files && files.length > 0) {
    const { error } = await admin.storage.from("cvs").remove(files.map((f) => `${user.id}/${f.name}`));
    if (error) return { status: "error", message: "We couldn't delete your files. Please try again." };
  }

  // 2. Delete the account. The database removes the profile, CV records and log with it.
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return { status: "error", message: "We couldn't delete your account. Please try again." };

  // 3. Keep an anonymous record that a deletion happened (no personal details).
  await admin.from("audit_log").insert({ user_id: null, action: "account_deleted", details: {} });
  await supabase.auth.signOut();
  redirect("/?deleted=1");
}
