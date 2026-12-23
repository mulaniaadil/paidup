import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CaseForm } from "@/components/case-form";
import { buttonClass } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/card";
import { getCase } from "@/lib/service";
import { requireUser } from "@/lib/supabase/server";
export const metadata = { title: "Edit case" };
export default async function EditCase({ params }: { params: Promise<{ id: string }> }) {
  const { db, userId } = await requireUser();
  const d = await getCase(db, userId, (await params).id);
  if (!d) notFound();
  if (["paid", "closed"].includes(d.row.status)) redirect(`/cases/${d.row.id}`);
  return <div className="space-y-6"><PageHeader title={`Edit ${d.row.buyer_name}`} eyebrow={<><Link href="/cases" className="hover:text-ink hover:underline">Cases</Link> / <Link href={`/cases/${d.row.id}`} className="hover:text-ink hover:underline">{d.row.case_reference}</Link></>}><Link href={`/cases/${d.row.id}`} className={buttonClass("outline")}>Cancel</Link></PageHeader><CaseForm defaults={d.row} caseId={d.row.id} /></div>;
}
