import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

/** Bypasses row-level security. Only lib/service.ts and lib/keys.ts use it, and they always scope by supplier or share token. */
export const adminClient = () =>
  createClient(env.supabaseUrl(), env.secretKey(), { auth: { persistSession: false, autoRefreshToken: false } });
