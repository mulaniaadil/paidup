import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { userClient } from "@/lib/supabase/server";

/** Landing point for Google and for the confirmation email. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const code = params.get("code");
  // Cancelling on Google's screen, or a refusal from it, comes back as an error with no code.
  if (!code && params.get("error")) return NextResponse.redirect(`${env.appUrl()}/login?notice=cancelled`);
  if (code) {
    const { error } = await (await userClient()).auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${env.appUrl()}/dashboard`);
  }
  return NextResponse.redirect(`${env.appUrl()}/login?notice=link`);
}
