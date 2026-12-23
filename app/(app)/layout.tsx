import { redirect } from "next/navigation";
import { Nav } from "@/components/nav";
import { getProfile } from "@/lib/service";
import { requireUser } from "@/lib/supabase/server";
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { db, userId } = await requireUser();
  const p = await getProfile(db, userId);
  if (!p.business_name) redirect("/welcome"); // first time in with Google
  const business = p.business_name;
  return (
    <div className="lg:flex">
      <Nav business={business} person={p.full_name !== business ? p.full_name : ""} />
      <main className="min-w-0 flex-1 px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8"><div className="mx-auto max-w-[76rem]">{children}</div></main>
    </div>
  );
}
