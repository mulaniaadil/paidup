"use client";
import { Search } from "lucide-react";
import { Input, Select } from "./ui/field";

/** A plain GET form, so a filtered list has its own address. Choosing a sort order applies at once. */
export function CaseFilters({ view, q, sort }: { view: string; q: string; sort: string }) {
  return (
    <form action="/cases" className="flex gap-2">
      <input type="hidden" name="view" value={view} />
      <div className="relative min-w-0 flex-1 sm:w-72"><Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-faint" /><Input name="q" type="search" defaultValue={q} aria-label="Search cases" placeholder="Buyer, invoice or work" className="pl-8.5" /></div>
      <Select name="sort" defaultValue={sort} aria-label="Sort by" className="w-auto" onChange={(e) => e.currentTarget.form?.requestSubmit()}><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="amount">Largest</option><option value="overdue">Most late</option></Select>
    </form>
  );
}
