import { NextResponse } from "next/server";
import { signedUrl } from "@/lib/service";
import { requireUser } from "@/lib/supabase/server";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { db } = await requireUser();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  // Row-level security returns nothing for another supplier's evidence.
  const { data } = await db.from("evidence").select("file_path").eq("id", id).maybeSingle();
  if (!data?.file_path) return new Response("Not found", { status: 404 });
  return NextResponse.redirect(await signedUrl(data.file_path));
}
