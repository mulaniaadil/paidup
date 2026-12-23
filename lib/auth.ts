import "server-only";
import { env } from "./env";

/** Asks Supabase whether Google is switched on, so the button never leads to an error page. */
export async function googleEnabled(): Promise<boolean> {
  try {
    const r = await fetch(`${env.supabaseUrl()}/auth/v1/settings`, { headers: { apikey: env.publishableKey() }, next: { revalidate: 60 }, signal: AbortSignal.timeout(3000) });
    return r.ok && (await r.json())?.external?.google === true;
  } catch {
    return false; // email sign-in still works
  }
}
