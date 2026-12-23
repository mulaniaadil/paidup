import { signOut } from "@/app/actions";
import { ProfileForm } from "@/components/connect";
import { Button } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/card";
import { getProfile } from "@/lib/service";
import { requireUser } from "@/lib/supabase/server";
export const metadata = { title: "Settings" };
export default async function Settings() {
  const { db, userId, email } = await requireUser();
  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="Settings" />
      <Card title="Business details" note="Used on new cases. Existing cases keep the details they were sent with."><ProfileForm p={await getProfile(db, userId)} /></Card>
      <Card title="Account"><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-muted">Signed in as {email}</p><form action={signOut}><Button type="submit" variant="outline">Sign out</Button></form></div></Card>
    </div>
  );
}
