import Link from "next/link";
import { cn } from "@/lib/cn";
import { day, daysBetween, plural, today } from "@/lib/format";
import type { CaseRow } from "@/lib/types";
import { DemoTag, Money, Status, todo } from "./bits";

function due(r: CaseRow) {
  if (["paid", "closed"].includes(r.status)) return null;
  if (r.days_overdue) return { text: `${plural(r.days_overdue, "day")} late`, late: true };
  const n = daysBetween(today(), r.due_date);
  return { text: n === 0 ? "Due today" : `in ${plural(n, "day")}`, late: false };
}
const promise = (r: CaseRow) => (r.promised_date && ["active", "missed"].includes(r.commitment_status!) ? `${r.commitment_status === "missed" ? "was" : "for"} ${day(r.promised_date)}` : null);

export function CaseTable({ rows }: { rows: CaseRow[] }) {
  return (
    <>
      <table className="hidden w-full md:table">
        <thead><tr className="border-b bg-wash text-left text-label text-muted [&_th]:px-3 [&_th]:py-2 [&_th]:font-medium [&_th:first-child]:pl-5 [&_th:last-child]:pr-5">
          <th>Buyer</th><th>Invoice</th><th>Due</th><th>Status</th><th className="text-right">Outstanding</th></tr></thead>
        <tbody>
          {rows.map((r) => {
            const d = due(r), next = todo(r);
            return (
              <tr key={r.id} className="group relative border-b align-top transition-colors last:border-0 hover:bg-wash [&_td]:px-3 [&_td]:py-3 [&_td:first-child]:pl-5 [&_td:last-child]:pr-5">
                <td className="max-w-56"><Link href={`/cases/${r.id}`} className="block truncate font-semibold after:absolute after:inset-0 group-hover:text-accent-dark">{r.buyer_name}</Link><span className="flex items-center gap-1.5 text-label text-muted">{r.case_reference}{r.is_demo && <DemoTag />}</span></td>
                <td className="fig whitespace-nowrap text-label leading-[1.3125rem]">{r.invoice_number}</td>
                <td className="whitespace-nowrap">{day(r.due_date)}{d && <span className={cn("block text-label", d.late ? "text-bad" : "text-muted")}>{d.text}</span>}</td>
                <td><Status status={r.status} />{(next || promise(r)) && <span className="block pl-4 text-label text-muted">{next ?? promise(r)}</span>}</td>
                <td className="text-right"><Money amount={r.outstanding} currency={r.currency} className="font-medium" />{r.amount_paid > 0 && r.outstanding > 0 && <span className="block text-label text-muted">of <Money amount={r.amount} currency={r.currency} /></span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <ul className="divide-y md:hidden">
        {rows.map((r) => {
          const d = due(r);
          return (
            <li key={r.id}><Link href={`/cases/${r.id}`} className="block px-4 py-3 active:bg-wash">
              <span className="flex justify-between gap-3"><span className="min-w-0 truncate font-semibold">{r.buyer_name}</span><Money amount={r.outstanding} currency={r.currency} className="font-medium" /></span>
              <span className="mt-1 flex items-center justify-between gap-3 text-label"><Status status={r.status} />{d && <span className={d.late ? "text-bad" : "text-muted"}>{d.late ? d.text : `Due ${day(r.due_date)}`}</span>}</span>
              {todo(r) && <span className="mt-0.5 block pl-4 text-label text-muted">{todo(r)}</span>}
            </Link></li>
          );
        })}
      </ul>
    </>
  );
}
