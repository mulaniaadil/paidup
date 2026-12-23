import Link from "next/link";
import { CaseForm } from "@/components/case-form";
import { PageHeader } from "@/components/ui/card";
import { today } from "@/lib/format";
import { getProfile } from "@/lib/service";
import { requireUser } from "@/lib/supabase/server";
export const metadata = { title: "New case" };
export default async function NewCase() {
  const { db, userId } = await requireUser();
  const p = await getProfile(db, userId);
  return <div className="space-y-6"><PageHeader title="New case" note={<>Have the files in Claude already? <Link href="/connect" className="font-medium text-accent hover:underline">Let Claude fill this in</Link></>} />
    <CaseForm defaults={{ supplier_name: p.business_name, supplier_contact: p.full_name, supplier_email: p.email, supplier_phone: p.phone, currency: "INR", invoice_date: today() }} /></div>;
}
