"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { env } from "@/lib/env";
import { publicMessage, UserError } from "@/lib/errors";
import { createKey, revokeKey } from "@/lib/keys";
import { buyerResponse, caseFields, casePatch, evidenceFields, isoDate, paymentFields } from "@/lib/schemas";
import * as service from "@/lib/service";
import { requireUser, userClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";

const str = (f: FormData, k: string) => String(f.get(k) ?? "");
const uuid = (f: FormData, k = "id") => z.uuid().parse(f.get(k));
const isFile = (v: unknown): v is File => v instanceof File && v.size > 0;
const maybeUpload = async (supplierId: string, file: unknown): Promise<{ file_path?: string; file_name?: string }> =>
  isFile(file) ? service.uploadFile(supplierId, file) : {};
const refresh = () => revalidatePath("/", "layout");

async function attempt(work: () => Promise<ActionResult | void>): Promise<ActionResult> {
  try {
    return (await work()) ?? { ok: true };
  } catch (e) {
    return { ok: false, error: publicMessage(e) };
  }
}
/** Runs as the signed-in supplier, then refreshes every page that shows case data. */
async function asSupplier(work: (supplierId: string) => Promise<ActionResult | void>) {
  const { userId } = await requireUser();
  const result = await attempt(() => work(userId));
  if (result.ok) refresh();
  return result;
}

// ---------- Account ----------
export async function signIn(f: FormData): Promise<ActionResult> {
  const { error } = await (await userClient()).auth.signInWithPassword({ email: str(f, "email").trim(), password: str(f, "password") });
  if (error) {
    if (error.code === "invalid_credentials") return { ok: false, error: "That email and password don't match." };
    if (error.code === "email_not_confirmed") return { ok: false, error: "Confirm your email first. Check your inbox." };
    console.error("[paidup] sign in", error.code, error.message);
    if (error.code === "email_provider_disabled") return { ok: false, error: "Email sign-in is switched off for this app." };
    if (error.status === 429) return { ok: false, error: "Too many attempts. Wait a minute and try again." };
    return { ok: false, error: "We couldn't sign you in just now. Please try again." };
  }
  redirect("/dashboard");
}
export async function googleSignIn(): Promise<ActionResult> {
  const { data, error } = await (await userClient()).auth.signInWithOAuth({ provider: "google",
    options: { redirectTo: `${env.appUrl()}/auth/callback`, queryParams: { prompt: "select_account" } } });
  if (error || !data.url) { console.error("[paidup] google", error?.message); return { ok: false, error: "Google sign-in isn't available right now. Use your email instead." }; }
  redirect(data.url);
}
export async function signUp(f: FormData): Promise<ActionResult> {
  const input = z.object({ full_name: z.string().trim().min(1, "Enter your name").max(120), business_name: z.string().trim().min(1, "Enter your business name").max(200),
    email: z.email("Enter a valid email address"), password: z.string().min(8, "Use at least 8 characters").max(72) }).safeParse(Object.fromEntries(f));
  if (!input.success) return { ok: false, error: input.error.issues[0].message };
  const { email, password, ...data } = input.data;
  const { data: created, error } = await (await userClient()).auth.signUp({ email, password, options: { data, emailRedirectTo: `${env.appUrl()}/auth/callback` } });
  if (error) { console.error("[paidup] signup", error.message); return { ok: false, error: "We couldn't create that account. Try another email or password." }; }
  if (!created.session) return { ok: true, message: "Check your email and open the link to finish signing up." };
  redirect("/dashboard");
}
export async function signOut() {
  await (await userClient()).auth.signOut();
  redirect("/login");
}

// ---------- Cases ----------
const caseForm = (f: FormData) => ({ ...Object.fromEntries([...f].filter(([k, v]) => k in caseFields.shape && typeof v === "string")),
  due_date_override: f.get("due_date_override") === "on" });

export async function createCaseAction(f: FormData) {
  let id = "";
  const result = await asSupplier(async (supplierId) => {
    const fields = caseFields.parse(caseForm(f));
    const items = z.array(evidenceFields).max(20).parse(JSON.parse(str(f, "evidence") || "[]"));
    const uploaded: string[] = [];
    try {
      const evidence = [];
      for (const [i, item] of items.entries()) {
        const file = f.get(`file_${i}`);
        const ref = await maybeUpload(supplierId, file);
        if (ref.file_path) uploaded.push(ref.file_path);
        evidence.push({ ...item, ...ref });
      }
      id = await service.createCase(supplierId, fields, evidence, "supplier");
    } catch (e) {
      if (uploaded.length) await service.deleteFiles(uploaded);
      throw e;
    }
  });
  if (result.ok) redirect(`/cases/${id}`);
  return result;
}
export async function updateCaseAction(f: FormData) {
  const result = await asSupplier((s) => service.updateCase(s, uuid(f), casePatch.parse(caseForm(f)), "supplier"));
  if (result.ok) redirect(`/cases/${uuid(f)}`);
  return result;
}
export async function addEvidenceAction(f: FormData) {
  return asSupplier(async (s) => {
    const item = evidenceFields.parse({ type: str(f, "type"), title: str(f, "title"), date: str(f, "date"), extracted_text: str(f, "extracted_text"), buyer_visible: f.get("buyer_visible") === "on" });
    const file = f.get("file");
    const ref = await maybeUpload(s, file);
    try {
      await service.addEvidence(s, uuid(f), { ...item, ...ref }, "supplier");
    } catch (e) {
      if (ref.file_path) await service.deleteFiles([ref.file_path]);
      throw e;
    }
  });
}
export const setVisibilityAction = async (f: FormData) => asSupplier((s) => service.setVisibility(s, uuid(f), f.get("visible") === "true"));
export const removeEvidenceAction = async (f: FormData) => asSupplier((s) => service.removeEvidence(s, uuid(f)));
export const shareAction = async (f: FormData) => asSupplier(async (s) => ({ ok: true, value: await service.shareCase(s, uuid(f), "supplier") }));
export const transitionAction = async (f: FormData) =>
  asSupplier((s) => service.transition(s, uuid(f), z.enum(["resend", "reset_link", "close", "reopen"]).parse(f.get("action"))));
export async function deleteDraftAction(f: FormData) {
  const result = await asSupplier((s) => service.deleteDraft(s, uuid(f)));
  if (result.ok) redirect("/cases");
  return result;
}
export const recordPaymentAction = async (f: FormData) => asSupplier((s) => service.recordPayment(s, uuid(f), paymentFields.parse(Object.fromEntries(f))));
export const recordPromiseAction = async (f: FormData) =>
  asSupplier((s) => service.recordPromise(s, uuid(f), isoDate.parse(f.get("date")), str(f, "note").slice(0, 500) || undefined, "supplier"));

// ---------- Settings ----------
/** The last step after a first Google sign-in. */
export async function completeProfileAction(f: FormData) {
  const result = await asSupplier((s) => service.saveProfile(s, z.object({ full_name: z.string().trim().min(1, "Enter your name").max(120),
    business_name: z.string().trim().min(1, "Enter your business name").max(200) }).parse(Object.fromEntries(f))));
  if (result.ok) redirect("/dashboard");
  return result;
}
export const saveProfileAction = async (f: FormData) => asSupplier(async (s) => {
  await service.saveProfile(s, z.object({ full_name: z.string().trim().max(120), business_name: z.string().trim().min(1, "Enter your business name").max(200), phone: z.string().trim().max(40) }).parse(Object.fromEntries(f)));
  return { ok: true, message: "Saved" };
});
export const createKeyAction = async (f: FormData) => asSupplier(async (s) => {
  const key = await createKey(s, z.string().trim().min(1, "Give this connection a name").max(60).parse(f.get("label")));
  return { ok: true, value: `${env.appUrl()}/api/mcp/${key}` };
});
export const revokeKeyAction = async (f: FormData) => asSupplier((s) => revokeKey(s, uuid(f)));

// ---------- Buyer ----------
export async function buyerAction(f: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const r = buyerResponse.parse(Object.fromEntries([...f].filter(([, v]) => v !== "")));
    if (r.type === "promise" && !r.date) throw new UserError("Choose a payment date.");
    if (r.type === "missing" && !r.reason) throw new UserError("Choose what is missing.");
    await service.respondAsBuyer(r);
    refresh();
  });
}
