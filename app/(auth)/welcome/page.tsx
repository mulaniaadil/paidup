import { redirect } from "next/navigation";
import { WelcomeForm } from "@/components/auth-form";
import { getProfile } from "@/lib/service";
import { requireUser } from "@/lib/supabase/server";
export const metadata = { title: "Welcome" };
/** Google gives us a name and an email, but buyers need to see a business. */
export default async function Welcome() {
  const { db, userId, email } = await requireUser();
  const p = await getProfile(db, userId);
  if (p.business_name) redirect("/dashboard");
  return (
    <div className="space-y-5">
      <div><h1 className="text-title font-semibold">What should buyers call you?</h1><p className="mt-1 text-muted">Signed in as {email}. You can change these later in Settings.</p></div>
      <WelcomeForm name={p.full_name} />
    </div>
  );
}
