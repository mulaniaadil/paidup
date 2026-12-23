"use client";
import { useState } from "react";
import { createKeyAction, revokeKeyAction, saveProfileAction } from "@/app/actions";
import type { Profile } from "@/lib/types";
import { CopyButton } from "./copy";
import { ActionForm, Notice, Submit, useAction } from "./form";
import { toast } from "./toast";
import { Button } from "./ui/button";
import { Dialog } from "./ui/dialog";
import { Field, Input } from "./ui/field";

export function ProfileForm({ p }: { p: Profile }) {
  return <ActionForm action={saveProfileAction} className="grid gap-4 sm:grid-cols-2">{(pending) => <>
    <Field label="Business name" hint="Buyers see this"><Input name="business_name" required defaultValue={p.business_name} /></Field>
    <Field label="Your name"><Input name="full_name" defaultValue={p.full_name} /></Field>
    <Field label="Phone" optional><Input name="phone" type="tel" defaultValue={p.phone} /></Field>
    <Field label="Email"><Input value={p.email} readOnly /></Field>
    <Submit pending={pending} className="w-fit">Save</Submit></>}</ActionForm>;
}
export function NewKey() {
  const [url, setUrl] = useState("");
  return (
    <div className="space-y-4">
      <ActionForm action={createKeyAction} resetOnDone onDone={(r) => setUrl(r.value ?? "")} className="space-y-3">{(pending) =>
        <div className="flex items-end gap-2"><Field label="Connection name" className="flex-1"><Input name="label" required maxLength={60} defaultValue="Claude" /></Field><Submit pending={pending}>Create link</Submit></div>}</ActionForm>
      {url && <div className="animate-rise space-y-2.5 rounded-control border border-accent/40 bg-accent-soft p-4" role="status"><p className="font-semibold">Copy this link now. It won&apos;t be shown again.</p>
        <div className="flex gap-2"><Input readOnly value={url} aria-label="Connection link" className="fig text-label sm:text-label" onFocus={(e) => e.target.select()} /><CopyButton text={url} done="Connection link copied" /></div>
        <p className="text-label text-muted">Treat it like a password: anyone who has it can read and change your cases.</p></div>}
    </div>
  );
}
export function Revoke({ id, label }: { id: string; label: string }) {
  const [open, setOpen] = useState(false);
  const { run, pending, result } = useAction(revokeKeyAction, () => { setOpen(false); toast("Disconnected"); });
  return (
    <Dialog open={open} onOpenChange={setOpen} title={`Disconnect ${label}?`} description="Claude loses access at once. To connect again you'll need a new link." trigger={<Button variant="danger" size="sm">Disconnect</Button>}>
      <div className="space-y-3"><Button variant="danger" className="w-full" disabled={pending} onClick={() => { const f = new FormData(); f.set("id", id); run(f); }}>Disconnect</Button><Notice result={result} /></div>
    </Dialog>
  );
}
