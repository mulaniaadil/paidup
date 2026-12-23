import Link from "next/link";
import { signIn } from "@/app/actions";
import { AuthForm } from "@/components/auth-form";
import { GoogleButton } from "@/components/google-button";
import { googleEnabled } from "@/lib/auth";
export const metadata = { title: "Sign in" };
export default async function Login({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const [{ notice }, google] = await Promise.all([searchParams, googleEnabled()]);
  return (
    <div className="space-y-5">
      <h1 className="text-title font-semibold">Sign in</h1>
      {notice === "link" && <p className="rounded-control bg-warn-soft px-3 py-2.5 text-warn">That link has expired or was opened in a different browser. If you already confirmed, sign in below.</p>}
      {notice === "cancelled" && <p className="rounded-control bg-warn-soft px-3 py-2.5 text-warn">Sign-in wasn&apos;t finished. Try again, or use your email.</p>}
      {google && <GoogleButton />}
      <AuthForm action={signIn} />
      <p className="text-muted">New here? <Link href="/signup" className="font-medium text-accent hover:underline">Create an account</Link></p>
    </div>
  );
}
