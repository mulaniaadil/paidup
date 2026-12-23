import Link from "next/link";
import { signUp } from "@/app/actions";
import { AuthForm } from "@/components/auth-form";
import { GoogleButton } from "@/components/google-button";
import { googleEnabled } from "@/lib/auth";
export const metadata = { title: "Create an account" };
export default async function Signup() {
  return (
    <div className="space-y-5">
      <h1 className="text-title font-semibold">Create an account</h1>
      {(await googleEnabled()) && <GoogleButton />}
      <AuthForm action={signUp} signup />
      <p className="text-muted">Already have one? <Link href="/login" className="font-medium text-accent hover:underline">Sign in</Link></p>
    </div>
  );
}
