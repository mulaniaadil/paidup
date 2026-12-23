import { z } from "zod";
import { EVIDENCE_TYPES, MISSING_REASONS, type MissingReason } from "./types";

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-12-15")
  .refine((v) => { const d = new Date(`${v}T00:00:00Z`); return !isNaN(+d) && d.toISOString().startsWith(v); }, "That date doesn't exist");
const text = (label: string, max = 200) => z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);
const optional = (max = 200) => z.string().trim().max(max, "That's too long").optional();
const email = z.union([z.literal(""), z.email("Enter a valid email address")]).optional();
export const amount = z.coerce.number("Enter an amount").positive("The amount must be above zero").max(999_999_999_999, "That amount is too large")
  .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-4, "Use at most two decimal places");
const currency = z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Use a three-letter currency code such as INR");

export const caseFields = z.object({
  supplier_name: text("Supplier name"), supplier_contact: optional(), supplier_email: email, supplier_phone: optional(40),
  buyer_name: text("Buyer name"), buyer_contact: optional(), buyer_email: email, buyer_phone: optional(40),
  invoice_number: text("Invoice number", 100), invoice_date: isoDate, due_date: isoDate, due_date_override: z.boolean().optional(),
  amount, currency, description: text("Description", 4000), purchase_order_number: optional(100), internal_notes: optional(4000),
  reminder_message: optional(2000),
  // An empty box clears the rate.
  late_interest_rate: z.union([z.literal(""), z.coerce.number("Enter a yearly rate, such as 18").min(0.01, "The interest rate must be above zero").max(100, "The interest rate can be up to 100% a year")
    .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-4, "Use at most two decimal places")]).optional(),
});
export const casePatch = caseFields.partial();

export const evidenceFields = z.object({
  type: z.enum(EVIDENCE_TYPES), title: text("Evidence title"), date: z.union([z.literal(""), isoDate]).optional(),
  extracted_text: optional(8000), buyer_visible: z.boolean().default(false),
});
export type EvidenceInput = z.infer<typeof evidenceFields>;

export const buyerResponse = z.object({
  token: z.string().regex(/^[0-9a-f]{64}$/), type: z.enum(["confirm", "missing", "promise"]),
  name: text("Your name", 120), message: optional(2000),
  reason: z.enum(Object.keys(MISSING_REASONS) as [MissingReason, ...MissingReason[]], "Choose what is missing").optional(),
  date: isoDate.optional(),
});
export const paymentFields = z.object({ amount, date: isoDate, reference: optional(100), notes: optional(1000) });

export const firstIssue = (e: z.ZodError) => {
  const i = e.issues[0];
  return i.message.startsWith("Invalid") && i.path.length ? `Check ${String(i.path.at(-1)).replaceAll("_", " ")}` : i.message;
};
