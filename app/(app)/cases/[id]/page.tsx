import { FileCheck2, FileText, Lock, Mail, MessageSquareText, PackageCheck, Paperclip, ReceiptText, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { DateRail, DemoTag, Money, Status, Timeline } from "@/components/bits";
import { CaseAction, EvidenceButton, EvidenceControls, PaymentButton, PromiseButton, ShareButton } from "@/components/case-actions";
import { buttonClass } from "@/components/ui/button";
import { Card, Empty, PageHeader } from "@/components/ui/card";
import { day, money, plural, shortMoment } from "@/lib/format";
import { getCase } from "@/lib/service";
import { requireUser } from "@/lib/supabase/server";
import { EVIDENCE_LABEL, MISSING_REASONS, type BuyerResponse, type CaseRow, type EvidenceType } from "@/lib/types";

export const metadata = { title: "Payment case" };
const ICON: Record<EvidenceType, LucideIcon> = { invoice: ReceiptText, purchase_order: FileText, delivery_note: PackageCheck, whatsapp: MessageSquareText, email: Mail, completion_proof: FileCheck2, other: Paperclip };
const COMMITMENT: Record<string, string> = { active: "Waiting", kept: "Kept", missed: "Missed", replaced: "Replaced" };

function nextStep(r: CaseRow) {
  switch (r.status) {
    case "draft": return "Check the details and choose what the buyer can see, then share the link.";
    case "awaiting_buyer": return "The link is on. Waiting for the buyer to answer.";
    case "confirmed": return "The buyer agrees with the invoice. Ask when they plan to pay.";
    case "info_requested": return "The buyer needs something. Add it as evidence, then mark it as answered.";
    case "disputed": return "The buyer disagrees with part of this. Agree a fix, edit the case, then mark it as answered.";
    case "promised": return `Payment is promised for ${day(r.promised_date!)}. Record it here when the money arrives.`;
    case "promise_missed": return `${day(r.promised_date!)} passed without payment. Ask for a new date.`;
    case "partially_paid": return `${money(r.outstanding, r.currency)} is still due.`;
    case "paid": return "Paid in full.";
    case "closed": return "This case is closed.";
  }
}
const answer = (b: BuyerResponse) => b.response_type === "promise" ? `Promised to pay on ${day(b.promised_payment_date!)}` : b.response_type === "confirm" ? "Confirmed the invoice details"
  : `${b.response_type === "dispute" ? "Disputed" : "Asked for something"}: ${MISSING_REASONS[b.reason!]}`;
/** Used when neither Claude nor the supplier has written a reminder. */
const standardReminder = (r: CaseRow) => `Hi${r.buyer_contact ? ` ${r.buyer_contact.split(" ")[0]}` : ""}, this is about invoice ${r.invoice_number} for ${money(r.outstanding, r.currency)}, due ${day(r.due_date)}. You can check the details and tell us when to expect payment here:`;
const Row = ({ label, children }: { label: ReactNode; children: ReactNode }) => <div className="grid grid-cols-[6.5rem_1fr] gap-3"><dt className="text-label leading-[1.3125rem] text-muted">{label}</dt><dd className="min-w-0 whitespace-pre-wrap break-words">{children}</dd></div>;

export default async function CasePage({ params }: { params: Promise<{ id: string }> }) {
  const { db, userId } = await requireUser();
  const d = await getCase(db, userId, (await params).id);
  if (!d) notFound();
  const { row: r, evidence, responses, commitments, payments, activity } = d;
  const open = !["paid", "closed"].includes(r.status);
  const shown = evidence.filter((e) => e.buyer_visible);
  return (
    <div className="space-y-6">
      <PageHeader title={r.buyer_name} eyebrow={<span className="flex items-center gap-1.5"><Link href="/cases" className="hover:text-ink hover:underline">Cases</Link><span aria-hidden>/</span>{r.case_reference}{r.is_demo && <DemoTag />}</span>}
        note={<>Invoice <span className="fig">{r.invoice_number}</span></>}>
        {open && <Link href={`/cases/${r.id}/edit`} className={buttonClass("outline")}>Edit</Link>}
        {r.status !== "closed" && r.status !== "paid" && <ShareButton id={r.id} draft={r.status === "draft"} visible={shown.map((e) => e.title)} message={r.reminder_message ?? standardReminder(r)} subject={`Invoice ${r.invoice_number} from ${r.supplier_name}`} phone={r.buyer_phone} email={r.buyer_email} />}
      </PageHeader>

      <section aria-label="Invoice overview" className="overflow-hidden rounded-panel border bg-surface">
        <div className="grid gap-7 p-5 md:grid-cols-[15rem_1fr] md:gap-10">
          <div>
            <p className="text-label text-muted">{r.status === "paid" ? "Paid" : "Outstanding"}</p>
            <p className="mt-0.5"><Money amount={r.status === "paid" ? r.amount : r.outstanding} currency={r.currency} className="text-amount font-medium tracking-[-0.05em]" /></p>
            {r.amount_paid > 0 && r.outstanding > 0 && <p className="mt-1 text-label text-muted"><Money amount={r.amount_paid} currency={r.currency} /> of <Money amount={r.amount} currency={r.currency} /> paid</p>}
            {r.days_overdue > 0 && <p className="mt-1 font-medium text-bad">{plural(r.days_overdue, "day")} overdue</p>}
            {!!r.interest_accrued && <p className="mt-0.5 text-label text-muted">plus <Money amount={r.interest_accrued} currency={r.currency} className="text-ink" /> interest at {r.late_interest_rate}% a year</p>}
          </div>
          <DateRail invoiceDate={r.invoice_date} dueDate={r.due_date} promised={r.commitment_status === "replaced" ? null : r.promised_date} missed={r.commitment_status === "missed"} settled={!open} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t bg-wash px-5 py-3">
          <p className="min-w-0 flex-1 basis-72"><Status status={r.status} className="mr-3" /><span className="text-muted">{nextStep(r)}</span></p>
          <div className="flex flex-wrap gap-2">
            {["info_requested", "disputed"].includes(r.status) && <CaseAction id={r.id} action="resend" primary />}
            {open && <><PromiseButton id={r.id} /><PaymentButton id={r.id} outstanding={r.outstanding} /></>}
            {r.status === "closed" && <CaseAction id={r.id} action="reopen" primary />}
          </div>
        </div>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          <Card title="Evidence" note={evidence.length ? `${shown.length} of ${evidence.length} shown to the buyer` : undefined} flush action={r.status !== "closed" && <EvidenceButton id={r.id} />}>
            {evidence.length ? <ul className="divide-y">{evidence.map((e) => {
              const Icon = ICON[e.type];
              return (
                <li key={e.id} className="flex gap-3 px-4 py-4 sm:px-5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-control bg-canvas text-muted max-sm:hidden"><Icon className="size-4.5" strokeWidth={1.75} /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                      <div className="min-w-0"><p className="break-words font-semibold">{e.title}</p><p className="text-label text-muted">{EVIDENCE_LABEL[e.type]}, {e.evidence_date ? day(e.evidence_date) : `added ${day(e.uploaded_at)}`}</p></div>
                      <EvidenceControls id={e.id} visible={e.buyer_visible} title={e.title} />
                    </div>
                    {e.extracted_text && <p className="mt-2 max-w-[65ch] whitespace-pre-wrap break-words border-l-2 border-line-strong pl-3 text-muted">{e.extracted_text}</p>}
                    {e.file_path && <a href={`/api/evidence/${e.id}`} target="_blank" rel="noreferrer" className="mt-2 inline-flex max-w-full items-center gap-1.5 font-medium text-accent hover:underline"><FileText className="size-4 shrink-0" /><span className="truncate">Open {e.file_name ?? "file"}</span></a>}
                  </div>
                </li>);
            })}</ul> : <Empty title="No evidence yet">Add the invoice, a delivery note or the chat where they approved the work.</Empty>}
          </Card>
          <Card title="Buyer responses" flush={responses.length > 0}>
            {responses.length ? <ul className="divide-y">{responses.map((b, i) => (
              <li key={b.id} className="px-4 py-4 sm:px-5">
                <p className={i === 0 ? "font-semibold" : "font-medium text-muted"}>{answer(b)}</p>
                <p className="text-label text-muted">{b.buyer_name}, {shortMoment(b.created_at)}</p>
                {b.message && <blockquote className="mt-2 max-w-[65ch] whitespace-pre-wrap break-words border-l-2 border-accent pl-3">{b.message}</blockquote>}
              </li>))}</ul> : <p className="text-muted">{r.status === "draft" ? "The buyer link is off, so nobody has been asked yet." : "No answer yet."}</p>}
          </Card>
          <Card title="Activity"><Timeline items={activity} /></Card>
        </div>

        <div className="min-w-0 space-y-6">
          <Card title="Details"><dl className="space-y-2.5">
            <Row label="Delivered">{r.description}</Row>
            {r.purchase_order_number && <Row label="PO number"><span className="fig">{r.purchase_order_number}</span></Row>}
            <Row label="Buyer">{[r.buyer_name, r.buyer_contact, r.buyer_email, r.buyer_phone].filter(Boolean).join("\n")}</Row>
            <Row label="From">{[r.supplier_name, r.supplier_contact, r.supplier_email, r.supplier_phone].filter(Boolean).join("\n")}</Row>
          </dl></Card>
          {commitments.length > 0 && <Card title="Promised dates" flush><ul className="divide-y">{commitments.map((c) => (
            <li key={c.id} className="flex items-baseline justify-between gap-3 px-4 py-2.5 sm:px-5"><span className={c.commitment_status === "replaced" ? "text-muted line-through" : "font-medium"}>{day(c.promised_date)}</span>
              <span className={`text-label ${c.commitment_status === "missed" ? "text-bad" : "text-muted"}`}>{COMMITMENT[c.commitment_status]}{c.recorded_by !== "buyer" && ", logged by you"}</span></li>))}</ul></Card>}
          {payments.length > 0 && <Card title="Payments received" flush><ul className="divide-y">{payments.map((p) => <li key={p.id} className="flex justify-between gap-3 px-4 py-2.5 sm:px-5"><span className="min-w-0">{day(p.payment_date)}{p.reference && <span className="fig block truncate text-label text-muted">{p.reference}</span>}</span><Money amount={+p.amount} currency={r.currency} className="font-medium" /></li>)}</ul></Card>}
          {(r.reminder_message || r.internal_notes) && <Card title={<span className="flex items-center gap-1.5"><Lock className="size-3.5 text-faint" />Private to you</span>}><div className="space-y-4">
            {r.reminder_message && <div><p className="text-label text-muted">Reminder draft</p><p className="mt-0.5 whitespace-pre-wrap break-words">{r.reminder_message}</p></div>}
            {r.internal_notes && <div><p className="text-label text-muted">Notes</p><p className="mt-0.5 whitespace-pre-wrap break-words">{r.internal_notes}</p></div>}</div></Card>}
          <div className="flex flex-wrap gap-1">
            {!["draft", "closed", "paid"].includes(r.status) && <CaseAction id={r.id} action="reset_link" />}
            {r.status === "draft" ? <CaseAction id={r.id} action="delete" /> : r.status !== "closed" && <CaseAction id={r.id} action="close" />}
          </div>
        </div>
      </div>
    </div>
  );
}
