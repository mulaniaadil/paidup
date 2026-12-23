import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import type { z } from "zod";
import { env } from "./env";
import { check, UserError } from "./errors";
import { today, addDays } from "./format";
import type { caseFields, casePatch, EvidenceInput } from "./schemas";
import { adminClient } from "./supabase/admin";
import type { Activity, BuyerResponse, CaseRow, CaseStatus, Commitment, Evidence, Payment, Profile, PublicCase } from "./types";

/**
 * Everything the web app and the MCP server do to a case goes through this file.
 * `supplierId` always comes from a verified session or a verified connection key,
 * never from user input.
 */
export type Actor = "supplier" | "claude";
type FileRef = { file_path?: string; file_name?: string };

// ---------- Reads ----------
export type CaseFilter = {
  view?: string; statuses?: CaseStatus[]; buyer?: string; search?: string; overdueOnly?: boolean;
  invoiceFrom?: string; invoiceTo?: string; promisedFrom?: string; promisedTo?: string; sort?: string;
};

/** `db` may be the signed-in user's client (row-level security applies) or the admin client; both are scoped by supplier. */
export async function listCases(db: SupabaseClient, supplierId: string, f: CaseFilter = {}): Promise<CaseRow[]> {
  await adminClient().rpc("refresh_missed_promises", { p_supplier: supplierId }).then(check);
  let rows = check(await db.from("case_overview").select("*").eq("supplier_id", supplierId)
    .order("created_at", { ascending: false }).limit(1000)) as CaseRow[];
  rows = rows.map((r) => ({ ...r, amount: +r.amount, amount_paid: +r.amount_paid, outstanding: +r.outstanding,
    late_interest_rate: r.late_interest_rate === null ? null : +r.late_interest_rate, interest_accrued: r.interest_accrued === null ? null : +r.interest_accrued }));
  const has = (hay: string | null, needle: string) => !!hay?.toLowerCase().includes(needle.trim().toLowerCase());
  rows = rows.filter((r) =>
    (!f.statuses?.length || f.statuses.includes(r.status)) &&
    (!f.buyer || has(r.buyer_name, f.buyer)) &&
    (!f.search || has(r.buyer_name, f.search) || has(r.invoice_number, f.search) || has(r.description, f.search) || has(r.case_reference, f.search)) &&
    (!f.overdueOnly || r.is_overdue) &&
    (!f.invoiceFrom || r.invoice_date >= f.invoiceFrom) && (!f.invoiceTo || r.invoice_date <= f.invoiceTo) &&
    ((!f.promisedFrom && !f.promisedTo) || (r.promised_date !== null && r.commitment_status !== "replaced"
      && r.promised_date >= (f.promisedFrom ?? "") && r.promised_date <= (f.promisedTo ?? "9999"))));
  if (f.sort === "oldest") rows.reverse();
  if (f.sort === "amount") rows.sort((a, b) => b.outstanding - a.outstanding);
  if (f.sort === "overdue") rows.sort((a, b) => b.days_overdue - a.days_overdue);
  return rows;
}

export function summarise(rows: CaseRow[]) {
  const active = rows.filter((r) => !["paid", "closed"].includes(r.status));
  const total = (list: CaseRow[], of: (r: CaseRow) => number = (r) => r.outstanding) => {
    const by = new Map<string, number>();
    list.forEach((r) => by.set(r.currency, (by.get(r.currency) ?? 0) + of(r)));
    // Different currencies are never added together.
    return [...by].map(([currency, amount]) => ({ currency, amount: Math.round(amount * 100) / 100 })).sort((a, b) => b.amount - a.amount);
  };
  const overdue = active.filter((r) => r.is_overdue);
  const promised = active.filter((r) => r.commitment_status === "active");
  return {
    active, overdue, promised: promised.sort((a, b) => a.promised_date!.localeCompare(b.promised_date!)),
    awaiting: active.filter((r) => r.status === "awaiting_buyer"),
    missed: active.filter((r) => r.commitment_status === "missed"),
    outstandingTotal: total(active), overdueTotal: total(overdue), promisedTotal: total(promised),
    awaitingTotal: total(active.filter((r) => r.status === "awaiting_buyer")),
    interestTotal: total(active.filter((r) => r.interest_accrued), (r) => r.interest_accrued ?? 0),
  };
}

export type CaseDetail = { row: CaseRow; evidence: Evidence[]; responses: BuyerResponse[]; commitments: Commitment[]; payments: Payment[]; activity: Activity[] };

/** Accepts a case id or a reference such as PU-1001. Returns null when it isn't this supplier's case. */
export async function getCase(db: SupabaseClient, supplierId: string, idOrRef: string): Promise<CaseDetail | null> {
  const row = (await listCases(db, supplierId)).find((r) => r.id === idOrRef || r.case_reference === idOrRef.trim().toUpperCase());
  if (!row) return null;
  const of = (table: string, order = "created_at") =>
    db.from(table).select("*").eq("case_id", row.id).order(order, { ascending: false }).then(check);
  const [evidence, responses, commitments, payments, activity] = await Promise.all([
    of("evidence", "uploaded_at"), of("buyer_responses"), of("payment_commitments"), of("payment_records"), of("activity_logs")]);
  return { row, evidence, responses, commitments, payments, activity } as CaseDetail;
}
export async function requireCase(supplierId: string, idOrRef: string) {
  const found = await getCase(adminClient(), supplierId, idOrRef);
  if (!found) throw new UserError(`No case found for "${idOrRef}".`);
  return found;
}
export async function recentActivity(db: SupabaseClient, caseIds: string[], limit = 6) {
  if (!caseIds.length) return [];
  return check(await db.from("activity_logs").select("*").in("case_id", caseIds.slice(0, 200))
    .neq("event_type", "evidence_added").order("created_at", { ascending: false }).limit(limit)) as Activity[];
}
export async function getProfile(db: SupabaseClient, id: string) {
  return check(await db.from("profiles").select("*").eq("id", id).single()) as Profile;
}

// ---------- Writes ----------
export async function createCase(supplierId: string, fields: z.infer<typeof caseFields>, evidence: (EvidenceInput & FileRef)[], actor: Actor) {
  return check(await adminClient().rpc("create_payment_case",
    { p_supplier: supplierId, p_case: fields, p_evidence: evidence, p_actor: actor })) as string;
}
export async function updateCase(supplierId: string, caseId: string, patch: z.infer<typeof casePatch>, actor: Actor) {
  const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
  check(await adminClient().rpc("update_payment_case", { p_supplier: supplierId, p_case: caseId, p_patch: clean, p_actor: actor }));
}
export async function addEvidence(supplierId: string, caseId: string, item: EvidenceInput & FileRef, actor: Actor) {
  return check(await adminClient().rpc("add_case_evidence", { p_supplier: supplierId, p_case: caseId, p_item: item, p_actor: actor })) as string;
}
export async function setVisibility(supplierId: string, evidenceId: string, visible: boolean) {
  check(await adminClient().rpc("set_evidence_visibility", { p_supplier: supplierId, p_evidence: evidenceId, p_visible: visible }));
}
export async function removeEvidence(supplierId: string, evidenceId: string) {
  const path = check(await adminClient().rpc("delete_evidence", { p_supplier: supplierId, p_evidence: evidenceId })) as string | null;
  if (path) await deleteFiles([path]);
}
export async function shareCase(supplierId: string, caseId: string, actor: Actor) {
  const token = check(await adminClient().rpc("share_case", { p_supplier: supplierId, p_case: caseId, p_actor: actor })) as string;
  return `${env.appUrl()}/p/${token}`;
}
export async function transition(supplierId: string, caseId: string, action: string) {
  check(await adminClient().rpc("transition_case", { p_supplier: supplierId, p_case: caseId, p_action: action }));
}
export async function deleteDraft(supplierId: string, caseId: string) {
  const paths = check(await adminClient().rpc("delete_draft_case", { p_supplier: supplierId, p_case: caseId })) as string[];
  if (paths?.length) await deleteFiles(paths);
}
export async function recordPromise(supplierId: string, caseId: string, date: string, note: string | undefined, actor: Actor) {
  check(await adminClient().rpc("record_supplier_promise", { p_supplier: supplierId, p_case: caseId, p_date: date, p_note: note ?? null, p_actor: actor }));
}
export async function recordPayment(supplierId: string, caseId: string, p: { amount: number; date: string; reference?: string; notes?: string }) {
  check(await adminClient().rpc("record_case_payment", { p_supplier: supplierId, p_case: caseId, p_amount: p.amount, p_date: p.date,
    p_reference: p.reference ?? null, p_notes: p.notes ?? null }));
}
export async function saveProfile(supplierId: string, p: Partial<Omit<Profile, "id" | "email">>) {
  check(await adminClient().from("profiles").update(p).eq("id", supplierId));
}
export async function refreshAllPromises() {
  return check(await adminClient().rpc("refresh_missed_promises", { p_supplier: null })) as number;
}

// ---------- Buyer link ----------
const TOKEN = /^[0-9a-f]{64}$/;
export async function getPublicCase(token: string): Promise<PublicCase | null> {
  if (!TOKEN.test(token)) return null;
  const c = check(await adminClient().rpc("get_public_case", { p_token: token })) as PublicCase | null;
  return c && { ...c, amount: +c.amount, outstanding: +c.outstanding, amount_paid: +c.amount_paid };
}
export async function respondAsBuyer(r: { token: string; type: string; name: string; message?: string; reason?: string; date?: string }) {
  return check(await adminClient().rpc("submit_buyer_response", { p_token: r.token, p_type: r.type, p_name: r.name,
    p_message: r.message ?? null, p_reason: r.reason ?? null, p_date: r.date ?? null })) as CaseStatus;
}
export async function publicFilePath(token: string, evidenceId: string) {
  if (!TOKEN.test(token) || !/^[0-9a-f-]{36}$/.test(evidenceId)) return null;
  return check(await adminClient().rpc("get_public_file", { p_token: token, p_evidence: evidenceId })) as string | null;
}

// ---------- Files ----------
export const MAX_FILE = 4 * 1024 * 1024;
const KINDS: [string, string, (b: Buffer) => boolean][] = [
  ["application/pdf", "pdf", (b) => b.subarray(0, 5).toString() === "%PDF-"],
  ["image/png", "png", (b) => b.readUInt32BE(0) === 0x89504e47],
  ["image/jpeg", "jpg", (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ["image/webp", "webp", (b) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP"],
];
export async function uploadFile(supplierId: string, file: File): Promise<Required<FileRef>> {
  if (file.size > MAX_FILE) throw new UserError("Files can be up to 4 MB.");
  const bytes = Buffer.from(await file.arrayBuffer());
  // The type is read from the file's contents, not from its name.
  const kind = bytes.length > 12 ? KINDS.find(([, , test]) => test(bytes)) : undefined;
  if (!kind) throw new UserError("Upload a PDF, PNG, JPG or WebP file.");
  const path = `${supplierId}/${randomUUID()}.${kind[1]}`;
  const { error } = await adminClient().storage.from("evidence").upload(path, bytes, { contentType: kind[0] });
  if (error) throw new Error(`Upload failed: ${error.message}`);
  return { file_path: path, file_name: file.name.slice(0, 200) };
}
export async function deleteFiles(paths: string[]) {
  const { error } = await adminClient().storage.from("evidence").remove(paths);
  if (error) console.error("[paidup] could not remove files", error.message);
}
export async function signedUrl(path: string) {
  const { data, error } = await adminClient().storage.from("evidence").createSignedUrl(path, 60);
  if (error) throw new Error(`Could not open file: ${error.message}`);
  return data.signedUrl;
}
export const defaultWeek = () => ({ from: today(), to: addDays(today(), 7) });
