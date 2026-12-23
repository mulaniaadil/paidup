"use client";
import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";
import { useRef, useState, useTransition, type ComponentProps, type FormEvent, type ReactNode } from "react";
import type { ActionResult } from "@/lib/types";
import { Button } from "./ui/button";

type Action = (f: FormData) => Promise<ActionResult>;

/** Runs a server action without clearing the form when something needs fixing. */
export function useAction(action: Action, onDone?: (r: ActionResult & { ok: true }) => void) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  const busy = useRef(false);
  const run = (data: FormData) => {
    if (busy.current) return; // ignore a second tap
    busy.current = true;
    setResult(null);
    start(async () => {
      try {
        const r = await action(data);
        setResult(r);
        if (r?.ok) onDone?.(r);
      } catch (e) {
        if (e && typeof e === "object" && "digest" in e && String(e.digest).startsWith("NEXT_REDIRECT")) throw e;
        setResult({ ok: false, error: "We couldn't reach PaidUp. Check your connection and try again." });
      } finally {
        busy.current = false;
      }
    });
  };
  return { run, pending, result };
}
export function Notice({ result }: { result: ActionResult | null }) {
  if (!result || (result.ok && !result.message)) return null;
  const Icon = result.ok ? CircleCheck : CircleAlert;
  return (
    <p role={result.ok ? "status" : "alert"} className={`flex items-start gap-2 rounded-control px-3 py-2.5 text-body ${result.ok ? "bg-accent-soft text-accent-dark" : "bg-bad-soft text-bad"}`}>
      <Icon className="mt-0.5 size-4 shrink-0" />{result.ok ? result.message : result.error}
    </p>
  );
}
export function ActionForm({ action, onDone, children, className, resetOnDone }: { action: Action; onDone?: (r: ActionResult & { ok: true }) => void; children: (pending: boolean) => ReactNode; className?: string; resetOnDone?: boolean }) {
  const form = useRef<HTMLFormElement>(null);
  const { run, pending, result } = useAction(action, (r) => { if (resetOnDone) form.current?.reset(); onDone?.(r); });
  const submit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); run(new FormData(e.currentTarget)); };
  return <form ref={form} onSubmit={submit} className={className ?? "space-y-4"}>{children(pending)}<Notice result={result} /></form>;
}
export function Submit({ pending, children, ...p }: { pending: boolean } & ComponentProps<typeof Button>) {
  return <Button type="submit" disabled={pending} {...p}>{pending && <LoaderCircle className="animate-spin" />}{children}</Button>;
}
