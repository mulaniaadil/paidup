import { NextResponse } from "next/server";
import { publicFilePath, signedUrl } from "@/lib/service";

export async function GET(_: Request, { params }: { params: Promise<{ token: string; id: string }> }) {
  const { token, id } = await params;
  const path = await publicFilePath(token, id);
  if (!path) return new Response("Not found", { status: 404 });
  return NextResponse.redirect(await signedUrl(path));
}
