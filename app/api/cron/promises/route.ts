import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { refreshAllPromises } from "@/lib/service";

/** Vercel runs this daily, so missed promises are logged even if nobody opens the app. */
export async function GET(request: Request) {
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${env.cronSecret()}`);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return new Response("Unauthorized", { status: 401 });
  return Response.json({ missed: await refreshAllPromises() });
}
