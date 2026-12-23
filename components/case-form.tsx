"use client";
import { FileText, FileUp, MessageSquareText, Trash2 } from "lucide-react";
import { useRef, useState, type DragEvent, type ReactNode } from "react";
import { createCaseAction, updateCaseAction } from "@/app/actions";
import { cn } from "@/lib/cn";
import { day, daysBetween, money, plural, today } from "@/lib/format";
import { EVIDENCE_LABEL, EVIDENCE_TYPES, type CaseRow, type EvidenceType } from "@/lib/types";
import { Notice, Submit, useAction } from "./form";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Field, Input, Select, Textarea } from "./ui/field";
import { Visibility } from "./visibility";

type Item = { key: string; file?: File; type: EvidenceType; title: string; date: string; extracted_text: string; buyer_visible: boolean };
type Defaults = Partial<Record<keyof CaseRow, unknown>>;
export const FILE_TYPES = "application/pdf,image/png,image/jpeg,image/webp";
const LOCKED = ["confirmed", "promised", "promise_missed", "partially_paid"];
const LIMIT = 4 * 1024 * 1024;

/** A starting guess from the file's name. The supplier can change it. */
const guessType = (name: string): EvidenceType => /inv/i.test(name) ? "invoice" : /\bpo\b|purchase/i.test(name) ? "purchase_order" : /deliver|challan/i.test(name) ? "delivery_note"
  : /whats|chat/i.test(name) ? "whatsapp" : /mail/i.test(name) ? "email" : "other";
const size = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function Section({ title, note, children, first }: { title: string; note?: string; children: ReactNode; first?: boolean }) {
  return <section className={cn("grid gap-x-8 gap-y-4 px-4 py-6 sm:px-6 xl:grid-cols-[11rem_minmax(0,1fr)]", !first && "border-t")}><div><h2 className="text-section font-semibold">{title}</h2>{note && <p className="mt-1 text-label text-muted">{note}</p>}</div><div className="min-w-0">{children}</div></section>;
}

export function CaseForm({ defaults, caseId }: { defaults: Defaults; caseId?: string }) {
  const { run, pending, result } = useAction(caseId ? updateCaseAction : createCaseAction);
  const [items, setItems] = useState<Item[]>([]);
  const [problem, setProblem] = useState("");
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const val = (k: keyof CaseRow) => (defaults[k] ?? "") as string;
  const [live, setLive] = useState({ buyer: val("buyer_name"), number: val("invoice_number"), amount: String(val("amount")), currency: val("currency") || "INR", due: val("due_date"), issued: val("invoice_date"), rate: String(val("late_interest_rate")) });
  const locked = LOCKED.includes(String(defaults.status));
  const badOrder = !!live.due && !!live.issued && live.due < live.issued;
  const late = live.due ? daysBetween(live.due, today()) : 0;
  const set = (k: keyof typeof live) => (e: { target: { value: string } }) => setLive((s) => ({ ...s, [k]: e.target.value }));
  const patch = (key: string, p: Partial<Item>) => setItems((all) => all.map((i) => (i.key === key ? { ...i, ...p } : i)));
  const currency = /^[A-Z]{3}$/i.test(live.currency) ? live.currency.toUpperCase() : "INR";
  const total = items.reduce((n, i) => n + (i.file?.size ?? 0), 0);
  const daily = ((Number(live.amount) || 0) * (Number(live.rate) || 0)) / 36500;

  const add = (files: FileList | null) => {
    const good = [...(files ?? [])].filter((f) => FILE_TYPES.split(",").includes(f.type));
    setProblem(good.length < (files?.length ?? 0) ? "Only PDF, PNG, JPG and WebP files can be added." : "");
    setItems((all) => [...all, ...good.map((file) => ({ key: crypto.randomUUID(), file, type: guessType(file.name), title: file.name.replace(/\.[^.]+$/, "").slice(0, 200), date: "", extracted_text: "", buyer_visible: false }))].slice(0, 20));
  };
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); };

  return (
    <form className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]" onSubmit={(e) => {
      e.preventDefault();
      if (total > LIMIT) return setProblem("The files add up to more than 4 MB. Remove one, or add it after creating the case.");
      setProblem("");
      const data = new FormData(e.currentTarget);
      items.forEach((i, n) => i.file && data.set(`file_${n}`, i.file));
      data.set("evidence", JSON.stringify(items.map(({ key: _key, file: _file, ...i }) => i)));
      run(data);
    }}>
      {caseId && <input type="hidden" name="id" value={caseId} />}
      <div className="overflow-hidden rounded-panel border bg-surface">
        {!caseId && <Section first title="Documents" note="The invoice, a delivery note, or the chat where they approved the work.">
          <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}
            className={cn("rounded-panel border border-dashed border-faint/70 bg-wash px-5 py-6 text-center transition-colors", over && "border-accent bg-accent-soft")}>
            <FileUp className="mx-auto size-6 text-faint" strokeWidth={1.5} />
            <p className="mt-2 font-medium">Drop files here</p><p className="text-label text-muted">PDF or image, 4 MB in total</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Button variant="outline" size="sm" onClick={() => picker.current?.click()}>Choose files</Button>
              <Button variant="outline" size="sm" onClick={() => setItems((a) => [...a, { key: crypto.randomUUID(), type: "whatsapp", title: "WhatsApp chat", date: "", extracted_text: "", buyer_visible: false }])}><MessageSquareText />Paste a chat or note</Button>
            </div>
            <input ref={picker} type="file" multiple hidden accept={FILE_TYPES} aria-label="Choose files" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
          </div>
          {items.length > 0 && <ul className="mt-4 divide-y rounded-panel border">{items.map((it) => (
            <li key={it.key} className="space-y-3 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="flex min-w-0 items-center gap-2 text-label text-muted">{it.file ? <><FileText className="size-4 shrink-0" /><span className="truncate">{it.file.name}</span><span className="fig shrink-0">{size(it.file.size)}</span></> : <><MessageSquareText className="size-4 shrink-0" />Pasted text</>}</p>
                <Button variant="ghost" size="sm" aria-label={`Remove ${it.title || "item"}`} className="w-8 px-0 max-lg:w-10" onClick={() => setItems((a) => a.filter((x) => x.key !== it.key))}><Trash2 /></Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_10rem_9.5rem]">
                <Field label="Title"><Input required value={it.title} maxLength={200} onChange={(e) => patch(it.key, { title: e.target.value })} /></Field>
                <Field label="Type"><Select value={it.type} onChange={(e) => patch(it.key, { type: e.target.value as EvidenceType })}>{EVIDENCE_TYPES.map((t) => <option key={t} value={t}>{EVIDENCE_LABEL[t]}</option>)}</Select></Field>
                <Field label="Date" optional><Input type="date" value={it.date} onChange={(e) => patch(it.key, { date: e.target.value })} /></Field>
              </div>
              {(!it.file || it.extracted_text) && <Field label="Exact words"><Textarea value={it.extracted_text} maxLength={8000} onChange={(e) => patch(it.key, { extracted_text: e.target.value })} /></Field>}
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-label text-muted">{it.buyer_visible ? "Shown on the buyer's page once you share the link" : "Only you can see this"}</span><Visibility visible={it.buyer_visible} onChange={(v) => patch(it.key, { buyer_visible: v })} label={`Who can see ${it.title || "this item"}`} /></div>
            </li>))}</ul>}
        </Section>}

        <Section first={!!caseId} title="Buyer" note="Who owes you the money."><div className="grid gap-4 sm:grid-cols-2">
          <Field label="Company or person" className="sm:col-span-2"><Input name="buyer_name" required maxLength={200} defaultValue={live.buyer} onChange={set("buyer")} /></Field>
          <Field label="Contact person" optional className="sm:col-span-2"><Input name="buyer_contact" defaultValue={val("buyer_contact")} /></Field>
          <Field label="Email" optional><Input name="buyer_email" type="email" defaultValue={val("buyer_email")} /></Field>
          <Field label="Phone" optional><Input name="buyer_phone" type="tel" placeholder="+91" defaultValue={val("buyer_phone")} /></Field>
        </div></Section>

        <Section title="Invoice" note="Copy these from the invoice. The buyer checks them."><div className="grid gap-4 sm:grid-cols-2">
          {locked && <p className="rounded-control bg-accent-soft px-3 py-2.5 sm:col-span-2">The buyer has agreed to this invoice, so its number, amount and currency are locked.</p>}
          <Field label="Invoice number"><Input name="invoice_number" required maxLength={100} readOnly={locked} defaultValue={live.number} onChange={set("number")} className="fig" /></Field>
          <Field label="Purchase order number" optional><Input name="purchase_order_number" defaultValue={val("purchase_order_number")} className="fig" /></Field>
          <div className="grid grid-cols-[1fr_5.5rem] gap-2 sm:col-span-2"><Field label="Amount"><Input name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" required readOnly={locked} defaultValue={live.amount} onChange={set("amount")} className="fig" /></Field>
            <Field label="Currency"><Input name="currency" required maxLength={3} minLength={3} pattern="[A-Za-z]{3}" title="Three letters, such as INR" readOnly={locked} defaultValue={live.currency} onChange={set("currency")} className="fig uppercase" /></Field></div>
          <Field label="Invoice date"><Input name="invoice_date" type="date" required defaultValue={live.issued} onChange={set("issued")} /></Field>
          <Field label="Due date"><Input name="due_date" type="date" required defaultValue={live.due} onChange={set("due")} /></Field>
          {badOrder && <label className="flex items-start gap-2.5 rounded-control bg-warn-soft p-3 text-warn sm:col-span-2"><input type="checkbox" name="due_date_override" defaultChecked={!!defaults.due_date_override} className="mt-0.5 size-4 accent-accent" />The due date is before the invoice date. Tick this if that is correct.</label>}
          <Field label="Work or goods delivered" hint="The buyer sees this" className="sm:col-span-2"><Textarea name="description" required maxLength={4000} defaultValue={val("description")} /></Field>
        </div></Section>

        <Section title="Follow-up" note="Private to you. The buyer page never shows these."><div className="grid gap-4">
          <Field label="Reminder message" optional hint="Ready to copy when you share the link. PaidUp adds the link and never sends it for you."><Textarea name="reminder_message" maxLength={2000} rows={4} defaultValue={val("reminder_message")} /></Field>
          <Field label="Late payment interest, % a year" optional hint={daily ? `About ${money(Math.round(daily * 100) / 100, currency)} for each day it is late. An estimate for you.` : "Only if your invoice or contract allows it."}><Input name="late_interest_rate" type="number" inputMode="decimal" min="0.01" max="100" step="0.01" defaultValue={live.rate} onChange={set("rate")} className="fig max-w-32" /></Field>
          <Field label="Notes" optional><Textarea name="internal_notes" maxLength={4000} defaultValue={val("internal_notes")} /></Field>
        </div></Section>

        <Section title="Your details" note="How you appear to the buyer."><div className="grid gap-4 sm:grid-cols-2">
          <Field label="Business name"><Input name="supplier_name" required defaultValue={val("supplier_name")} /></Field>
          <Field label="Contact person" optional><Input name="supplier_contact" defaultValue={val("supplier_contact")} /></Field>
          <Field label="Email" optional><Input name="supplier_email" type="email" defaultValue={val("supplier_email")} /></Field>
          <Field label="Phone" optional><Input name="supplier_phone" type="tel" defaultValue={val("supplier_phone")} /></Field>
        </div></Section>
      </div>

      <aside className="min-w-0 lg:sticky lg:top-8"><Card title="Summary">
        <p className="text-label text-muted">{live.number ? <>Invoice <span className="fig">{live.number}</span></> : "Amount due"}</p>
        <p className="fig truncate text-[1.75rem] font-medium leading-9">{money(Number(live.amount) || 0, currency)}</p>
        <dl className="mt-4 space-y-2 border-t pt-4 [&>div]:flex [&>div]:justify-between [&>div]:gap-4 [&_dd]:min-w-0 [&_dd]:truncate [&_dd]:font-medium [&_dt]:text-muted">
          <div><dt>Buyer</dt><dd>{live.buyer || "Not set"}</dd></div>
          <div><dt>Due</dt><dd>{live.due ? day(live.due) : "Not set"}</dd></div>
          {late > 0 && <div><dt>Overdue</dt><dd className="text-bad">{plural(late, "day")}</dd></div>}
          {late > 0 && daily > 0 && !defaults.amount_paid && <div><dt>Interest so far</dt><dd className="fig">{money(Math.round(daily * late * 100) / 100, currency)}</dd></div>}
          {!caseId && <div><dt>Evidence</dt><dd>{items.length ? `${items.length}, ${items.filter((i) => i.buyer_visible).length} shown` : "None"}</dd></div>}
        </dl>
        <div className="mt-5 space-y-3"><Submit pending={pending} className="w-full">{caseId ? "Save changes" : "Create case"}</Submit>
          <Notice result={problem ? { ok: false, error: problem } : result} />
          {!caseId && <p className="text-label text-muted">This saves a private draft. The buyer sees nothing until you share the link.</p>}</div>
      </Card></aside>
    </form>
  );
}
