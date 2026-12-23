import "server-only";

function required(name: string, value: string | undefined) {
  if (!value) throw new Error(`Missing environment variable ${name}. See .env.example.`);
  return value;
}
export const env = {
  supabaseUrl: () => required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
  publishableKey: () => required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
  secretKey: () => required("SUPABASE_SECRET_KEY", process.env.SUPABASE_SECRET_KEY),
  cronSecret: () => required("CRON_SECRET", process.env.CRON_SECRET),
  /** Never built from request headers: a forged Host header could otherwise poison buyer links. */
  appUrl: () => {
    const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
    const url = process.env.NEXT_PUBLIC_APP_URL || (vercel ? `https://${vercel}` : "http://localhost:3000");
    return url.replace(/\/+$/, "");
  },
};
