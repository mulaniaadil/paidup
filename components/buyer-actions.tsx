"use client";
import { CalendarCheck, ChevronRight, CircleCheck, CircleHelp } from "lucide-react";
import { useState } from "react";
import { buyerAction } from "@/app/actions";
import { addDays, day, today } from "@/lib/format";
import { MISSING_REASONS } from "@/lib/types";
import { ActionForm, Submit } from "./form";
import { Dialog } from "./ui/dialog";
import { Button } from "./ui/button";
import { Field, Input, Select, Textarea } from "./ui/field";

type Kind = "confirm" | "missing" | "promise";
const OPTIONS: { kind: Kind; title: string; note: string; dialog: string; text: string; send: string; Icon: typeof CircleHelp }[] = [
  { kind: "confirm", title: "Confirm details", note: "The invoice is correct", dialog: "Confirm the invoice details", text: "This says you received the invoice and agree with it. It doesn't mean payment has been made.", send: "Confirm details", Icon: CircleCheck },
  { kind: "missing", title: "Something is missing", note: "Ask for a document or a correction", dialog: "What do you need?", text: "The supplier will see your answer and can fix it.", send: "Send to supplier", Icon: CircleHelp },
  { kind: "promise", title: "Promise a payment date", note: "Say when you expect to pay", dialog: "When will this be paid?", text: "The supplier will see this date.", send: "Send payment date", Icon: CalendarCheck },
];
export function BuyerActions({ token, supplier, promised, previous }: { token: string; supplier: string; promised: string | null; previous: string | null }) {
  const [open, setOpen] = useState<Kind | null>(null);
  const [done, setDone] = useState<Kind | null>(null);
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const sheet = ({ kind, title, note, dialog, text, send, Icon }: (typeof OPTIONS)[number], trigger?: React.ReactNode) => (
    <Dialog key={kind} open={open === kind} onOpenChange={(v) => setOpen(v ? kind : null)} title={dialog} description={text}
      trigger={trigger ?? <button type="button" className="group flex min-h-16 w-full items-center gap-3.5 px-4 py-3 text-left transition-colors first:rounded-t-panel last:rounded-b-panel hover:bg-accent-soft active:bg-accent-soft">
        <Icon className="size-5 shrink-0 text-accent" /><span className="min-w-0 flex-1"><span className="block font-semibold">{kind === "promise" && promised ? "Change the payment date" : title}</span><span className="block text-body text-muted">{note}</span></span>
        <ChevronRight className="size-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5" /></button>}>
      <ActionForm action={buyerAction} onDone={() => { setOpen(null); setDone(kind); }}>{(pending) => <>
        <input type="hidden" name="token" value={token} /><input type="hidden" name="type" value={kind} />
        {kind === "promise" && <Field label="Expected payment date"><Input name="date" type="date" required min={today()} max={addDays(today(), 180)} value={date} onChange={(e) => setDate(e.target.value)} className="h-12 sm:h-12" /></Field>}
        {kind === "missing" && <Field label="What's missing or wrong?"><Select name="reason" required defaultValue="" className="h-12 sm:h-12"><option value="" disabled>Choose one</option>{Object.entries(MISSING_REASONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>}
        <Field label="Your name"><Input name="name" required maxLength={120} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className="h-12 sm:h-12" /></Field>
        <Field label="Message" optional><Textarea name="message" maxLength={2000} /></Field>
        <Submit pending={pending} size="lg" className="w-full">{send}</Submit></>}</ActionForm>
    </Dialog>
  );
  if (done) return (
    <div role="status" className="animate-rise rounded-panel border border-accent/40 bg-accent-soft p-5">
      <CircleCheck className="size-6 text-accent" />
      <h2 className="mt-3 text-lg font-semibold tracking-tight">{done === "promise" ? `Payment date sent: ${day(date)}` : done === "confirm" ? "Details confirmed" : "Your question has been sent"}</h2>
      <p className="mt-1 text-body text-muted">Your response has been shared with {supplier}. You can close this page, or come back to the same link later.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {done === "confirm" && !promised && sheet(OPTIONS[2], <Button><CalendarCheck />Add a payment date</Button>)}
        <Button variant="outline" onClick={() => setDone(null)}>Change my answer</Button>
      </div>
    </div>
  );
  return (
    <section>
      <h2 className="text-lg font-semibold tracking-tight">{previous ? "Update your response" : "How would you like to respond?"}</h2>
      <p className="mt-1 text-body text-muted">{previous ?? "No account needed. It takes less than a minute."}</p>
      <div className="mt-4 divide-y rounded-panel border border-line-strong">{OPTIONS.map((o) => sheet(o))}</div>
    </section>
  );
}
