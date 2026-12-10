import { NextResponse } from "next/server";
import { createUserClient, getCurrentUser } from "@/lib/auth/user-client";

/** Downloads one of the user's own CVs through a link that expires after 60 seconds. */
export async function GET(request: Request, { params }: RouteContext<"/profile/cv/[id]">) {
  const { id } = await params;
  const supabase = await createUserClient();
  const user = supabase ? await getCurrentUser(supabase) : null;
  if (!supabase || !user) return NextResponse.redirect(new URL("/login", request.url));

  // Row Level Security means this only finds the CV if it belongs to this user.
  const { data: doc } = await supabase.from("cv_documents").select("storage_path, file_name").eq("id", id).maybeSingle();
  if (!doc) return new NextResponse("Not found", { status: 404 });

  const { data, error } = await supabase.storage.from("cvs").createSignedUrl(doc.storage_path, 60, { download: doc.file_name });
  if (error || !data) return new NextResponse("Download failed", { status: 500 });
  return NextResponse.redirect(data.signedUrl);
}
