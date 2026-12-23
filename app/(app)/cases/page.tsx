import { Plus } from "lucide-react";
import Link from "next/link";
import { todo } from "@/components/bits";
import { CaseFilters } from "@/components/case-filters";
import { CaseTable } from "@/components/case-table";
import { buttonClass } from "@/components/ui/button";
import { Card, Empty, PageHeader } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { listCases } from "@/lib/service";
import { requireUser } from "@/lib/supabase/server";
import type { CaseRow } from "@/lib/types";

export const metadata = { title: "Cases" };
const VIEWS: [string, string, (r: CaseRow) => boolean][] = [
  ["all", "All", () => true], ["open", "Open", (r) => !["paid", "closed"].includes(r.status)], ["todo", "Needs you", (r) => !!todo(r)],
  ["overdue", "Overdue", (r) => r.is_overdue], ["awaiting", "Awaiting response", (r) => r.status === "awaiting_buyer"], ["confirmed", "Confirmed", (r) => r.status === "confirmed"],
  ["queries", "Info requested", (r) => r.status === "info_requested"], ["disputed", "Disputed", (r) => r.status === "disputed"],
  ["promised", "Promised", (r) => r.commitment_status === "active"], ["missed", "Missed", (r) => r.commitment_status === "missed" && r.outstanding > 0 && r.status !== "closed"],
  ["paid", "Paid", (r) => r.status === "paid"]];

export default async function Cases({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { view = "all", q = "", sort = "newest" } = await searchParams;
  const { db, userId } = await requireUser();
  const found = await listCases(db, userId, { search: q, sort });
  const rows = found.filter((VIEWS.find(([k]) => k === view) ?? VIEWS[0])[2]);
  const link = (v: string) => `/cases?${new URLSearchParams({ view: v, ...(q && { q }), ...(sort !== "newest" && { sort }) })}`;
  // An empty view is only worth a tab while you are standing in it.
  const tabs = VIEWS.map(([key, label, test]) => ({ key, label, n: found.filter(test).length })).filter((t) => t.n || t.key === "all" || t.key === view);
  return (
    <div className="space-y-5">
      <PageHeader title="Cases"><CaseFilters key={`${view}${q}${sort}`} view={view} q={q} sort={sort} /></PageHeader>
      <Card flush>
        <nav className="flex gap-5 overflow-x-auto overflow-y-hidden border-b px-4 [scrollbar-width:none] sm:px-5" aria-label="Filter by status">
          {tabs.map((t) => <Link key={t.key} href={link(t.key)} aria-current={t.key === view ? "true" : undefined} className={cn("shrink-0 whitespace-nowrap border-b-2 border-transparent py-3 text-label font-medium text-muted transition-colors hover:text-ink", t.key === view && "border-ink text-ink")}>{t.label} <span className="fig ml-0.5 font-normal text-muted">{t.n}</span></Link>)}
        </nav>
        {rows.length ? <CaseTable rows={rows} /> : q ? <Empty title={`No cases match "${q}"`} action={<Link href={`/cases?view=${view}`} className={buttonClass("outline")}>Clear search</Link>}>Try part of the buyer&apos;s name or the invoice number.</Empty>
          : <Empty title={view === "all" ? "No cases yet" : "No cases in this view"} action={<Link href="/cases/new" className={buttonClass("outline")}><Plus />New case</Link>} />}
      </Card>
    </div>
  );
}
