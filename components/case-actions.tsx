"use client";
import { Link2, Mail, MessageCircle, Paperclip, Trash2 } from "lucide-react";
import { useState } from "react";
import * as act from "@/app/actions";
import { addDays, today } from "@/lib/format";
import { EVIDENCE_LABEL, EVIDENCE_TYPES } from "@/lib/types";
import { FILE_TYPES } from "./case-form";
import { CopyButton } from "./copy";
import { ActionForm, Notice, Submit, useAction } from "./form";
import { toast } from "./toast";
import { Button, buttonClass } from "./ui/button";
import { Dialog } from "./ui/dialog";
import { Field, Input, Select, Textarea } from "./ui/field";
import { Visibility } from "./visibility";

const form = (o: Record<string, string>) => { const f = new FormData(); Object.entries(o).forEach(([k, v]) => f.set(k, v)); return f; };

type ShareProps = { id: string; draft: boolean; visible: string[]; message: string; subject: string; phone: string | null; email: string | null };
/** Turns the link on and prepares the message. PaidUp never sends it: the supplier does, from their own WhatsApp or email. */
export function ShareButton({ id, draft, visible, message, subject, phone, email }: ShareProps) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [text, setText] = useState(message);
  const { run, pending, result } = useAction(act.shareAction, (r) => setUrl(r.value ?? ""));
  const full = `${text.trim()}\n\n${url}`;
  // WhatsApp needs a country code. Without one, it asks the supplier to pick the contact.
  const digits = phone?.replace(/\D/g, "") ?? "";
  const whatsapp = `https://wa.me/${phone?.trim().startsWith("+") || digits.length > 10 ? digits.replace(/^00/, "") : ""}?text=${encodeURIComponent(full)}`;
  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (v) setText(message); if (v && !draft) run(form({ id })); if (!v) setUrl(""); }} title={draft && !url ? "Turn on the buyer link?" : "Send to buyer"}
      trigger={<Button><Link2 />{draft ? "Share with buyer" : "Send to buyer"}</Button>}
      description={draft && !url ? "Anyone with the link can see this request and answer it. You send it yourself, by email or chat." : "They can answer without an account. PaidUp doesn't send anything for you."}>
      <div className="space-y-4">
        <div className="rounded-control bg-canvas px-3.5 py-3"><p className="text-label font-medium">Evidence the buyer can see</p>{visible.length ? <ul className="mt-1 text-muted">{visible.map((v, i) => <li key={i}>{v}</li>)}</ul> : <p className="mt-1 text-muted">None. Only the invoice details are shown.</p>}</div>
        {url ? <>
          <div className="flex items-end gap-2"><Field label="Buyer link" className="flex-1"><Input readOnly value={url} className="fig text-label sm:text-label" onFocus={(e) => e.target.select()} /></Field><CopyButton text={url} variant="outline" label="Copy" done="Link copied" /></div>
          <Field label="Message" hint="The link is added at the end."><Textarea rows={5} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} /></Field>
          <div className="grid gap-2 sm:grid-cols-3"><CopyButton text={full} label="Copy message" done="Message copied" />
            <a className={buttonClass("outline")} href={whatsapp} target="_blank" rel="noreferrer"><MessageCircle />WhatsApp</a>
            <a className={buttonClass("outline")} href={`mailto:${email ? encodeURIComponent(email) : ""}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(full)}`}><Mail />Email</a></div>
        </> : <Button className="w-full" disabled={pending} onClick={() => run(form({ id }))}>{pending ? "Getting the link" : "Turn on link"}</Button>}
        <Notice result={result?.ok ? null : result} />
      </div>
    </Dialog>
  );
}
export function PaymentButton({ id, outstanding }: { id: string; outstanding: number }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen} title="Record a payment" description="Only record money you have actually received." trigger={<Button variant="outline">Record payment</Button>}>
      <ActionForm action={act.recordPaymentAction} onDone={() => { setOpen(false); toast("Payment recorded"); }}>{(p) => <>
        <input type="hidden" name="id" value={id} />
        <Field label="Amount received"><Input name="amount" type="number" inputMode="decimal" step="0.01" min="0.01" max={outstanding} required defaultValue={outstanding} className="fig" /></Field>
        <Field label="Date received"><Input name="date" type="date" required max={today()} defaultValue={today()} /></Field>
        <Field label="Reference" optional hint="Such as a UTR or cheque number"><Input name="reference" maxLength={100} /></Field>
        <Submit pending={p} className="w-full">Record payment</Submit></>}</ActionForm>
    </Dialog>
  );
}
export function PromiseButton({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen} title="Record a promise" description="Use this when the buyer gave you a date by phone or chat. It is logged as recorded by you." trigger={<Button variant="outline">Record promise</Button>}>
      <ActionForm action={act.recordPromiseAction} onDone={() => { setOpen(false); toast("Promise recorded"); }}>{(p) => <>
        <input type="hidden" name="id" value={id} />
        <Field label="Promised date"><Input name="date" type="date" required min={today()} max={addDays(today(), 180)} /></Field>
        <Field label="How they told you" optional><Input name="note" maxLength={500} /></Field>
        <Submit pending={p} className="w-full">Record promise</Submit></>}</ActionForm>
    </Dialog>
  );
}
export function EvidenceButton({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (v) setVisible(false); }} title="Add evidence" trigger={<Button variant="outline" size="sm"><Paperclip />Add evidence</Button>}>
      <ActionForm action={act.addEvidenceAction} onDone={() => { setOpen(false); toast("Evidence added"); }}>{(p) => <>
        <input type="hidden" name="id" value={id} />{visible && <input type="hidden" name="buyer_visible" value="on" />}
        <Field label="Title"><Input name="title" required maxLength={200} /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Type"><Select name="type">{EVIDENCE_TYPES.map((t) => <option key={t} value={t}>{EVIDENCE_LABEL[t]}</option>)}</Select></Field><Field label="Date" optional><Input name="date" type="date" /></Field></div>
        <Field label="Details or exact words" optional><Textarea name="extracted_text" maxLength={8000} /></Field>
        <Field label="File" optional hint="PDF or image, up to 4 MB"><Input name="file" type="file" accept={FILE_TYPES} className="h-auto py-1.5 sm:h-auto" /></Field>
        <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-label font-medium">Who can see it</span><Visibility visible={visible} onChange={setVisible} label="Who can see this evidence" /></div>
        <Submit pending={p} className="w-full">Add evidence</Submit></>}</ActionForm>
    </Dialog>
  );
}
export function EvidenceControls({ id, visible, title }: { id: string; visible: boolean; title: string }) {
  const [next, setNext] = useState(visible);
  // `visible` is still the value from before the change here.
  const vis = useAction(act.setVisibilityAction, () => toast(!visible ? "The buyer can see this now" : "Now private to you"));
  const del = useAction(act.removeEvidenceAction, () => toast("Evidence removed"));
  const [ask, setAsk] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-1">
      <Visibility label={`Who can see ${title}`} visible={vis.pending ? next : visible} disabled={vis.pending} onChange={(v) => { setNext(v); vis.run(form({ id, visible: String(v) })); }} />
      <Dialog open={ask} onOpenChange={setAsk} title={`Remove "${title}"?`} description="The item and its file are deleted. The history keeps a note that it was removed." trigger={<Button variant="ghost" size="sm" aria-label={`Remove ${title}`} className="w-8 px-0 max-lg:w-10"><Trash2 /></Button>}>
        <div className="space-y-3"><Button variant="danger" className="w-full" disabled={del.pending} onClick={() => del.run(form({ id }))}>Remove evidence</Button><Notice result={del.result} /></div>
      </Dialog>
      <Notice result={vis.result?.ok ? null : vis.result} />
    </div>
  );
}
const COPY = {
  resend: ["Mark as answered", "Ask the buyer again?", "The case goes back to awaiting the buyer. Let them know you've answered.", "Waiting for the buyer again"],
  reset_link: ["Replace buyer link", "Replace the buyer link?", "The current link stops working at once. You'll need to send the new one.", "Link replaced"],
  close: ["Close case", "Close this case?", "The buyer link stops working and the case leaves your totals. You can reopen it later.", "Case closed"],
  reopen: ["Reopen case", "Reopen this case?", "The case becomes active again.", "Case reopened"],
  delete: ["Delete draft", "Delete this draft?", "The case and its evidence are deleted. This can't be undone.", "Draft deleted"],
} as const;
export function CaseAction({ id, action, primary }: { id: string; action: keyof typeof COPY; primary?: boolean }) {
  const [open, setOpen] = useState(false);
  const [label, title, text, done] = COPY[action];
  const { run, pending, result } = useAction(action === "delete" ? act.deleteDraftAction : act.transitionAction, () => { setOpen(false); toast(done); });
  return (
    <Dialog open={open} onOpenChange={setOpen} title={title} description={text} trigger={<Button variant={primary ? "outline" : "ghost"} size={primary ? "md" : "sm"}>{label}</Button>}>
      <div className="space-y-3"><Button className="w-full" variant={action === "delete" ? "danger" : "primary"} disabled={pending} onClick={() => run(form({ id, action }))}>{label}</Button><Notice result={result} /></div>
    </Dialog>
  );
}
