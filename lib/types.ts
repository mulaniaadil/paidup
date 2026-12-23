export const STATUSES = ["draft", "awaiting_buyer", "confirmed", "info_requested", "disputed", "promised",
  "promise_missed", "partially_paid", "paid", "closed"] as const;
export type CaseStatus = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<CaseStatus, string> = {
  draft: "Draft", awaiting_buyer: "Awaiting buyer", confirmed: "Confirmed", info_requested: "Info requested",
  disputed: "Disputed", promised: "Payment promised", promise_missed: "Promise missed",
  partially_paid: "Partially paid", paid: "Paid", closed: "Closed",
};

export const EVIDENCE_TYPES = ["invoice", "purchase_order", "delivery_note", "whatsapp", "email",
  "completion_proof", "other"] as const;
export type EvidenceType = (typeof EVIDENCE_TYPES)[number];
export const EVIDENCE_LABEL: Record<EvidenceType, string> = {
  invoice: "Invoice", purchase_order: "Purchase order", delivery_note: "Delivery note", whatsapp: "WhatsApp excerpt",
  email: "Email", completion_proof: "Work completion proof", other: "Other",
};

export const MISSING_REASONS = {
  po_missing: "Purchase order missing", delivery_note_missing: "Delivery note missing",
  invoice_correction: "Invoice details need correction", document_required: "Supporting document required",
  quantity_mismatch: "Quantity doesn't match", amount_mismatch: "Amount doesn't match",
  not_agreed: "We don't agree with this invoice", other: "Something else",
} as const;
export type MissingReason = keyof typeof MISSING_REASONS;

export type CaseRow = {
  id: string; case_reference: string; supplier_id: string; supplier_name: string; supplier_contact: string | null;
  supplier_email: string | null; supplier_phone: string | null; buyer_name: string; buyer_contact: string | null;
  buyer_email: string | null; buyer_phone: string | null; invoice_number: string; invoice_date: string; due_date: string;
  due_date_override: boolean; amount: number; amount_paid: number; currency: string; description: string;
  purchase_order_number: string | null; internal_notes: string | null; status: CaseStatus; share_token: string;
  is_demo: boolean; created_at: string; updated_at: string; outstanding: number; days_overdue: number;
  is_overdue: boolean; promised_date: string | null; commitment_status: "active" | "kept" | "missed" | "replaced" | null;
  promise_recorded_by: string | null; last_response_at: string | null;
  reminder_message: string | null; late_interest_rate: number | null;
  /** Estimated simple interest so far. Null when no rate is set. Never shown to the buyer. */
  interest_accrued: number | null;
};
export type Evidence = { id: string; case_id: string; type: EvidenceType; title: string; evidence_date: string | null;
  extracted_text: string | null; file_path: string | null; file_name: string | null; buyer_visible: boolean; uploaded_at: string };
export type BuyerResponse = { id: string; case_id: string; response_type: "confirm" | "missing" | "dispute" | "promise";
  buyer_name: string; message: string | null; reason: MissingReason | null; promised_payment_date: string | null; created_at: string };
export type Commitment = { id: string; case_id: string; promised_date: string; commitment_status: string;
  previous_promised_date: string | null; recorded_by: string; created_at: string };
export type Payment = { id: string; amount: number; payment_date: string; reference: string | null; notes: string | null; created_at: string };
export type Activity = { id: string; case_id: string; actor_type: "supplier" | "claude" | "buyer" | "system"; event_type: string;
  event_description: string; metadata: Record<string, unknown>; created_at: string };
export type Profile = { id: string; full_name: string; business_name: string; email: string; phone: string };
export type PublicCase = Pick<CaseRow, "case_reference" | "supplier_name" | "buyer_name" | "invoice_number" | "invoice_date"
  | "due_date" | "purchase_order_number" | "amount" | "amount_paid" | "outstanding" | "currency" | "description" | "status" | "promised_date"> & {
  evidence: { id: string; type: EvidenceType; title: string; date: string | null; text: string | null; has_file: boolean }[];
  last_response: { type: BuyerResponse["response_type"]; created_at: string } | null;
};
export type ActionResult = { ok: true; message?: string; value?: string } | { ok: false; error: string };
