"use client";
import { completeProfileAction } from "@/app/actions";
import type { ActionResult } from "@/lib/types";
import { ActionForm, Submit } from "./form";
import { Field, Input } from "./ui/field";
export function AuthForm({ action, signup }: { action: (f: FormData) => Promise<ActionResult>; signup?: boolean }) {
  return (
    <ActionForm action={action}>
      {(pending) => <>
        {signup && <>
          <Field label="Your name"><Input name="full_name" required autoComplete="name" /></Field>
          <Field label="Business name" hint="Buyers see this on every payment request"><Input name="business_name" required autoComplete="organization" /></Field>
        </>}
        <Field label="Email"><Input name="email" type="email" required autoComplete="email" /></Field>
        <Field label="Password" hint={signup ? "At least 8 characters" : undefined}><Input name="password" type="password" required minLength={signup ? 8 : 1} autoComplete={signup ? "new-password" : "current-password"} /></Field>
        <Submit pending={pending} className="w-full">{signup ? "Create account" : "Sign in"}</Submit>
      </>}
    </ActionForm>
  );
}
export function WelcomeForm({ name }: { name: string }) {
  return <ActionForm action={completeProfileAction}>{(pending) => <>
    <Field label="Business name" hint="Buyers see this on every payment request"><Input name="business_name" required maxLength={200} autoComplete="organization" /></Field>
    <Field label="Your name"><Input name="full_name" required maxLength={120} defaultValue={name} autoComplete="name" /></Field>
    <Submit pending={pending} className="w-full">Continue</Submit></>}</ActionForm>;
}
