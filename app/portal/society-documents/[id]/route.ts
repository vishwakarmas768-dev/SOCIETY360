import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login", process.env.NEXT_PUBLIC_SITE_URL || "https://society360-beta.vercel.app"));
  const { id } = await params;
  const { data: document } = await supabase.from("society_documents")
    .select("id,society_id,storage_path,visibility").eq("id", id).eq("visibility", "members").maybeSingle();
  if (!document) return new NextResponse("Document not found", { status: 404 });
  const { data: membership } = await supabase.from("society_memberships").select("id")
    .eq("society_id", document.society_id).eq("user_id", user.id).eq("status", "active").maybeSingle();
  if (!membership) return new NextResponse("Access denied", { status: 403 });
  const { data, error } = await supabase.storage.from("society-documents").createSignedUrl(document.storage_path, 60);
  if (error || !data?.signedUrl) return new NextResponse("Document is unavailable", { status: 404 });
  return NextResponse.redirect(data.signedUrl);
}
