import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { daysBetween, day, money, plural, shortMoment, today } from "@/lib/format";
import { STATUS_LABEL, type Activity, type CaseRow, type CaseStatus } from "@/lib/types";

/** Hollow marks are waiting on someone; solid marks have an answer. The shape means colour is never the only signal. */
const mark: Record<CaseStatus, string> = {
  draft: "border-faint", closed: "border-line-strong bg-line-strong",
  awaiting_buyer: "border-warn-mark", promised: "border-warn-mark bg-warn-mark", partially_paid: "border-warn-mark bg-warn-mark",
  info_requested: "border-warn-mark bg-warn-mark", disputed: "border-bad bg-bad", promise_missed: "border-bad bg-bad",
  confirmed: "border-good", paid: "border-good bg-good",
};
export const Status = ({ status, className }: { status: CaseStatus; className?: string }) =>
  <span className={cn("inline-flex items-center gap-2 whitespace-nowrap font-medium", status === "closed" && "text-muted", className)}><span className={cn("size-2 shrink-0 rounded-full border-[1.5px]", mark[status])} aria-hidden />{STATUS_LABEL[status]}</span>;
export const DemoTag = () => <span className="whitespace-nowrap rounded-sm border border-line-strong px-1 text-[11px] leading-4 text-muted" title="Fictional sample data">Demo</span>;
export const Logo = ({ className }: { className?: string }) =>
  <span className={cn("text-xl font-bold lowercase tracking-[-0.045em]", className)}>paidup<span className="text-accent">.</span></span>;
export const Money = ({ amount, currency, className }: { amount: number; currency: string; className?: string }) =>
  <span className={cn("fig whitespace-nowrap", className)}>{money(amount, currency)}</span>;

/** What the supplier should do next, in a few words. Null when there is nothing to do but wait. */
export function todo(r: CaseRow): string | null {
  switch (r.status) {
    case "draft": return "Check and share it";
    case "info_requested": return "Send what they asked for";
    case "disputed": return "Resolve the dispute";
    case "promise_missed": return "Ask for a new date";
    case "confirmed": return r.days_overdue ? "Ask when they'll pay" : null;
    case "awaiting_buyer": return r.days_overdue ? "Send a reminder" : null;
    case "partially_paid": return r.days_overdue && r.commitment_status !== "active" ? "Follow up on the balance" : null;
    default: return null;
  }
}
const ACTOR = { supplier: "You", claude: "Claude, for you", buyer: "Buyer", system: "PaidUp" };
const actorMark = { supplier: "bg-line-strong", claude: "bg-warn-mark", buyer: "bg-accent", system: "bg-ink" };
export function Timeline({ items, detail }: { items: Activity[]; detail?: (a: Activity) => ReactNode }) {
  return (
    <ol>{items.map((a, i) => (
      <li key={a.id} className="relative flex gap-3 pb-4 last:pb-0">
        {i < items.length - 1 && <span className="absolute bottom-0 left-[3.5px] top-3 w-px bg-line" />}
        <span className={cn("relative mt-1.5 size-2 shrink-0 rounded-full", actorMark[a.actor_type])} aria-hidden />
        <div className="min-w-0"><p className="break-words">{a.event_description}</p><p className="text-label text-muted">{detail?.(a) ?? ACTOR[a.actor_type]}, <time dateTime={a.created_at}>{shortMoment(a.created_at)}</time></p></div>
      </li>))}</ol>
  );
}

type Mark = { label: string; date: string; tone?: "bad" | "wait" | "good"; now?: boolean };
/** The life of an invoice on one line: what was agreed, where today falls, and the gaps between. */
export function DateRail({ invoiceDate, dueDate, promised, missed, settled }: { invoiceDate: string; dueDate: string; promised?: string | null; missed?: boolean; settled?: boolean }) {
  const now = today();
  const late = !settled && dueDate < now;
  const marks: Mark[] = [
    { label: "Invoiced", date: invoiceDate },
    { label: "Due", date: dueDate, tone: late ? "bad" : undefined },
    ...(promised ? [{ label: missed ? "Promise missed" : "Promised", date: promised, tone: missed ? "bad" as const : settled ? "good" as const : "wait" as const }] : []),
    ...(settled ? [] : [{ label: "Today", date: now, now: true }]),
  ];
  marks.sort((a, b) => a.date.localeCompare(b.date) || (a.now ? 1 : 0) - (b.now ? 1 : 0));
  const dot = { bad: "bg-bad", wait: "bg-warn-mark", good: "bg-good" };
  return (
    <ol className="flex" aria-label="Key dates">
      {marks.map((m, i) => {
        const next = marks[i + 1];
        const gap = next ? daysBetween(m.date, next.date) : 0;
        const past = next && next.date <= now;
        return (
          <li key={m.label} className={cn("relative min-w-0", next && "flex-1")}>
            {next && <span className={cn("absolute left-1.5 right-0 top-[5px] h-0.5", past ? (late && m.date >= dueDate ? "bg-bad" : "bg-ink") : "bg-line-strong")} />}
            {next && gap > 0 && <span className={cn("absolute left-3 right-1 top-2.5 hidden text-center text-meta sm:block", past && late && m.date >= dueDate ? "text-bad" : "text-muted")}>{plural(gap, "day")}</span>}
            <span className={cn("relative block size-3 rounded-full ring-4 ring-surface", m.now ? "border-2 border-ink bg-surface" : m.tone ? dot[m.tone] : "bg-ink")} />
            <span className={cn("mt-5 block pr-2 text-label", m.tone === "bad" ? "text-bad" : "text-muted")}>{m.label}</span>
            <span className="block pr-2 text-label font-medium sm:text-body">{day(m.date).slice(0, -5)}<span className="hidden sm:inline">{day(m.date).slice(-5)}</span></span>
          </li>
        );
      })}
    </ol>
  );
}
