import Link from "next/link";
import { Money, Timeline, todo } from "@/components/bits";
import { CaseTable } from "@/components/case-table";
import { buttonClass } from "@/components/ui/button";
import { Card, Empty, PageHeader } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { day, daysBetween, money, plural, today } from "@/lib/format";
import { listCases, recentActivity, summarise } from "@/lib/service";
import { requireUser } from "@/lib/supabase/server";
import type { CaseRow } from "@/lib/types";

export const metadata = { title: "Overview" };
type Totals = { currency: string; amount: number }[];
const SHOWN = 8;
/** What needs the supplier comes first, then the most overdue, then the largest. */
const urgency = (a: CaseRow, b: CaseRow) => Number(!!todo(b)) - Number(!!todo(a)) || b.days_overdue - a.days_overdue || b.outstanding - a.outstanding;

function Metric({ href, label, totals, note, bad, lead }: { href: string; label: string; totals: Totals; note: string; bad?: boolean; lead?: boolean }) {
  return (
    <Link href={href} className="group min-w-0 bg-surface px-4 py-3.5 transition-colors hover:bg-wash sm:px-5 sm:py-4">
      <p className="text-label text-muted group-hover:text-ink">{label}</p>
      <p className={cn("fig mt-1 truncate font-medium", lead ? "text-[1.625rem] leading-8 sm:text-[1.875rem]" : "text-lg leading-8 sm:text-figure sm:leading-8", bad && "text-bad")}>{money(totals[0]?.amount ?? 0, totals[0]?.currency)}</p>
      <p className="mt-0.5 text-label text-muted">{totals.length > 1 ? `and ${totals.slice(1).map((x) => money(x.amount, x.currency)).join(", ")}` : note}</p>
    </Link>
  );
}

export default async function Dashboard() {
  const { db, userId } = await requireUser();
  const rows = await listCases(db, userId);
  if (!rows.length) return (
    <div className="mx-auto max-w-xl pt-10">
      <h1 className="text-title font-semibold">Add the first payment you&apos;re waiting for</h1>
      <p className="mt-2 text-muted">A case holds one unpaid invoice, the proof behind it and a page your buyer can answer.</p>
      <div className="mt-6 divide-y rounded-panel border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5"><div className="max-w-xs"><h2 className="font-semibold">Let Claude read your files</h2><p className="text-muted">Connect once, then describe the invoice or paste the chat in Claude.</p></div><Link href="/connect" className={buttonClass()}>Connect Claude</Link></div>
        <div className="flex flex-wrap items-center justify-between gap-3 p-5"><div className="max-w-xs"><h2 className="font-semibold">Enter it yourself</h2><p className="text-muted">Takes about two minutes with the invoice in front of you.</p></div><Link href="/cases/new" className={buttonClass("outline")}>New case</Link></div>
      </div>
    </div>
  );
  const s = summarise(rows);
  const activity = await recentActivity(db, rows.map((r) => r.id), 7);
  const buyer = new Map(rows.map((r) => [r.id, r]));
  const open = [...s.active].sort(urgency);
  const waiting = open.filter(todo).length;
  const interest = s.interestTotal[0];
  return (
    <div className="space-y-6">
      <PageHeader title="Overview" note={waiting ? <>{plural(waiting, "case")} {waiting === 1 ? "needs" : "need"} something from you. <Link href="/cases?view=todo" className="font-medium text-accent hover:underline">Review</Link></> : "Nothing needs you right now."} />
      <section aria-label="Totals" className="grid grid-cols-2 gap-px overflow-hidden rounded-panel border bg-line max-sm:[&>:first-child]:col-span-2 max-sm:[&>:last-child]:col-span-2 lg:grid-cols-[1.35fr_1fr_1fr_1fr]">
        <Metric lead href="/cases?view=open" label="Total outstanding" totals={s.outstandingTotal} note={`Across ${plural(s.active.length, "open case")}`} />
        <Metric href="/cases?view=overdue" label="Overdue" totals={s.overdueTotal} bad={s.overdue.length > 0} note={s.overdue.length ? plural(s.overdue.length, "case") + (interest ? `, plus ${money(Math.round(interest.amount), interest.currency)} interest` : "") : "Nothing is late"} />
        <Metric href="/cases?view=awaiting" label="Awaiting response" totals={s.awaitingTotal} note={s.awaiting.length ? `${plural(s.awaiting.length, "buyer")} to reply` : "Everyone has replied"} />
        <Metric href="/cases?view=promised" label="Promised" totals={s.promisedTotal} note={s.promised.length ? `Next on ${day(s.promised[0].promised_date!)}` : "No dates given yet"} />
      </section>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="space-y-6">
        <Card title="Open receivables" flush action={<Link href="/cases" className="text-label font-medium text-accent hover:underline">All cases</Link>}>
          {open.length ? <CaseTable rows={open.slice(0, SHOWN)} /> : <Empty title="Everything is paid or closed">New cases will show up here.</Empty>}
          {open.length > SHOWN && <Link href="/cases?view=open" className="block border-t px-5 py-3 text-label font-medium text-accent hover:bg-wash">Show {open.length - SHOWN} more</Link>}
        </Card>
          <Card title="Recent activity"><Timeline items={activity} detail={(a) => <Link href={`/cases/${a.case_id}`} className="hover:text-ink hover:underline">{buyer.get(a.case_id)?.buyer_name}</Link>} /></Card>
        </div>
          <Card title="Upcoming commitments" flush>{s.promised.length ? <ul className="divide-y">{s.promised.slice(0, 5).map((r) => {
            const n = daysBetween(today(), r.promised_date!);
            const [d, m] = day(r.promised_date!).split(" ");
            return <li key={r.id}><Link href={`/cases/${r.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-wash sm:px-5">
              <span className="w-9 shrink-0 rounded-control border py-1 text-center"><span className="fig block text-base font-medium leading-5">{d}</span><span className="block text-meta leading-3 text-muted">{m}</span></span>
              <span className="min-w-0 flex-1"><span className="block truncate font-medium">{r.buyer_name}</span><span className="block text-label text-muted">{n === 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`}</span></span>
              <Money amount={r.outstanding} currency={r.currency} className="font-medium" /></Link></li>;
          })}</ul> : <Empty title="No dates yet">When a buyer promises a date, it appears here.</Empty>}</Card>
      </div>
    </div>
  );
}
