import { CircleCheck, FileText, ShieldCheck } from "lucide-react";
import { DateRail, Logo, Money } from "@/components/bits";
import { BuyerActions } from "@/components/buyer-actions";
import { day } from "@/lib/format";
import { getPublicCase } from "@/lib/service";
import { EVIDENCE_LABEL, type PublicCase } from "@/lib/types";

export const metadata = { title: "Payment request", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const initials = (name: string) => name.split(/\s+/).filter((w) => /^[\p{L}\p{N}]/u.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
/** What the buyer already told the supplier, so coming back to the link never looks like starting again. */
function lastAnswer(c: PublicCase) {
  if (!c.last_response) return null;
  const on = day(c.last_response.created_at);
  switch (c.last_response.type) {
    case "promise": return c.promised_date && c.status === "promised" ? `You gave ${day(c.promised_date)} as the payment date.` : `You gave a payment date on ${on}.`;
    case "confirm": return `You confirmed these details on ${on}.`;
    default: return c.status === "awaiting_buyer" ? `You raised a question on ${on}, and ${c.supplier_name} has answered it. Please check again.` : `You raised a question on ${on}. ${c.supplier_name} has been told.`;
  }
}

export default async function BuyerPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const c = await getPublicCase(token);
  if (!c) return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-3 bg-surface p-6"><Logo /><h1 className="mt-4 text-title font-semibold">This link isn&apos;t active</h1>
      <p className="text-section text-muted">It may have been replaced or turned off. Ask the person who sent it for a new link.</p></main>
  );
  const paid = c.status === "paid", previous = lastAnswer(c);
  return (
    <div className="min-h-dvh bg-surface text-section">
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-4 sm:px-8 sm:py-5">
          <span className="grid size-10 shrink-0 place-items-center rounded-control bg-ink font-semibold text-white" aria-hidden>{initials(c.supplier_name)}</span>
          <div className="min-w-0"><p className="truncate font-semibold">{c.supplier_name}</p><p className="truncate text-body text-muted">Payment request for {c.buyer_name}</p></div>
        </div>
      </header>
      <main className="mx-auto grid max-w-5xl items-start gap-8 px-5 lg:grid-rows-[auto_1fr] pb-14 pt-7 sm:px-8 sm:pt-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-14">
        <div className="min-w-0">
          <h1 className="text-body text-muted">{paid ? "Paid" : "Amount due"} on invoice <span className="fig text-ink">{c.invoice_number}</span></h1>
          <p className="mt-1"><Money amount={paid ? c.amount : c.outstanding} currency={c.currency} className="text-[2.5rem] font-medium leading-[3rem] tracking-[-0.055em] sm:text-5xl sm:tracking-[-0.055em]" /></p>
          {c.amount_paid > 0 && !paid && <p className="mt-1 text-body text-muted"><Money amount={c.amount_paid} currency={c.currency} /> of <Money amount={c.amount} currency={c.currency} /> already paid</p>}
          <div className="mt-7"><DateRail invoiceDate={c.invoice_date} dueDate={c.due_date} promised={c.promised_date} missed={c.status === "promise_missed"} settled={paid} /></div>
          <dl className="mt-7 divide-y border-y [&>div]:grid [&>div]:gap-x-6 [&>div]:gap-y-0.5 [&>div]:py-3.5 sm:[&>div]:grid-cols-[9rem_1fr] [&_dd]:min-w-0 [&_dd]:whitespace-pre-wrap [&_dd]:break-words [&_dt]:text-body [&_dt]:text-muted">
            <div><dt>What was delivered</dt><dd>{c.description}</dd></div>
            {c.purchase_order_number && <div><dt>Purchase order</dt><dd className="fig">{c.purchase_order_number}</dd></div>}
          </dl>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-8 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {paid ? <div className="flex gap-3 rounded-panel bg-accent-soft p-5"><CircleCheck className="mt-0.5 size-5 shrink-0 text-accent" /><div><p className="font-semibold">This invoice is paid</p><p className="mt-0.5 text-body text-muted">Nothing more is needed from you.</p></div></div>
            : <BuyerActions token={token} supplier={c.supplier_name} promised={c.status === "promised" ? c.promised_date : null} previous={previous} />}
          <p className="mt-5 flex gap-2.5 text-label text-muted"><ShieldCheck className="mt-px size-4 shrink-0 text-faint" /><span>No payment is taken here. Pay {c.supplier_name} the way you normally do. If you don&apos;t recognise this request, contact them directly before replying.</span></p>
        </aside>

        {c.evidence.length > 0 && <section className="min-w-0">
          <h2 className="font-semibold">Supporting documents <span className="font-normal text-muted">({c.evidence.length})</span></h2>
          <ul className="mt-3 divide-y rounded-panel border">{c.evidence.map((e) => (
            <li key={e.id} className="p-4">
              <div className="flex items-start justify-between gap-4"><div className="min-w-0"><p className="break-words font-medium">{e.title}</p><p className="text-body text-muted">{EVIDENCE_LABEL[e.type]}{e.date && `, ${day(e.date)}`}</p></div>
                {e.has_file && <a href={`/p/${token}/file/${e.id}`} target="_blank" rel="noreferrer" aria-label={`Open ${e.title}`} className="-my-1 inline-flex min-h-11 shrink-0 items-center gap-1.5 font-medium text-accent hover:underline"><FileText className="size-4" />Open</a>}</div>
              {e.text && <p className="mt-2 whitespace-pre-wrap break-words text-body text-muted">{e.text}</p>}
            </li>))}</ul>
        </section>}
      </main>
      <footer className="border-t"><p className="mx-auto max-w-5xl px-5 py-5 text-label text-muted sm:px-8">Reference {c.case_reference}. Responses are recorded by <Logo className="text-label" /></p></footer>
    </div>
  );
}
