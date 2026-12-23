// Creates the demo supplier and five fictional cases. Safe to run again: it
// replaces its own demo cases and leaves cases made in the app or by Claude alone.
//   npm run seed              refresh the demo cases
//   npm run seed -- --reset   also delete every other case in the demo account
import { createClient } from "@supabase/supabase-js";

const need = (k) => process.env[k] || (console.error(`Missing ${k} in .env.local`), process.exit(1));
const db = createClient(need("NEXT_PUBLIC_SUPABASE_URL"), need("SUPABASE_SECRET_KEY"), { auth: { persistSession: false } });
const email = need("DEMO_EMAIL"), password = need("DEMO_PASSWORD");
const ok = ({ data, error }) => { if (error) { console.error(error.message); process.exit(1); } return data; };

const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const d = (n) => new Date(Date.parse(`${today}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const at = (n, h = 11) => `${d(n)}T${String(h).padStart(2, "0")}:00:00+05:30`;

let user = ok(await db.auth.admin.listUsers({ perPage: 1000 })).users.find((u) => u.email === email);
if (user) ok(await db.auth.admin.updateUserById(user.id, { password }));
else user = ok(await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: "Demo Owner", business_name: "Apex Creative Studio" } })).user;
ok(await db.from("profiles").update({ business_name: "Apex Creative Studio", full_name: "Demo Owner" }).eq("id", user.id));

let old = db.from("payment_cases").delete().eq("supplier_id", user.id);
if (!process.argv.includes("--reset")) old = old.eq("is_demo", true);
ok(await old);

const cases = [
  { buyer: "Northstar Coffee", contact: "Riya Sen", no: "INV-2026-032", amount: 45000, issued: -35, due: -5, what: "Menu design and print files for the winter launch.", status: "promised", rate: 18,
    reminder: "Hi Riya, hope the winter launch is going well. Invoice INV-2026-032 for the menu design is now past its due date. Could you confirm when we can expect payment?",
    evidence: [["invoice", "Invoice INV-2026-032", -35, "Menu design, 12 pages, with print-ready files. Total INR 45,000.", true], ["whatsapp", "Approval on WhatsApp", -30, "\"Menus look great, please go ahead and send the final files.\"", false]],
    response: ["promise", "Riya Sen", "Sorry for the delay. This is in our next payment run.", null, 4, -1] },
  { buyer: "BluePeak Technologies", contact: "Accounts team", no: "INV-2026-037", amount: 82000, issued: -22, due: 8, what: "Product launch video, 90 seconds, with two social cut-downs.", status: "awaiting_buyer",
    evidence: [["invoice", "Invoice INV-2026-037", -22, "Launch video package. Total INR 82,000.", true], ["purchase_order", "Purchase order BP-1182", -40, "PO BP-1182 for the launch video.", true]] },
  { buyer: "UrbanNest Interiors", contact: "Kabir Rao", no: "INV-2026-029", amount: 36500, issued: -28, due: -3, what: "Photography of three completed homes, 60 edited images.", status: "info_requested",
    evidence: [["invoice", "Invoice INV-2026-029", -28, "Interior photography. Total INR 36,500.", true]],
    response: ["missing", "Kabir Rao", "Could you send the delivery note for the edited images? Our accounts team needs it to release payment.", "delivery_note_missing", null, -2] },
  { buyer: "Greenfield Foods", contact: "Meera Joshi", no: "INV-2026-021", amount: 24000, issued: -60, due: -30, what: "Packaging label design for four products.", status: "promise_missed", rate: 18,
    reminder: "Hi Meera, just following up on invoice INV-2026-021 for the label design. The date we agreed has passed, so could you share a new one that works for your team?",
    evidence: [["invoice", "Invoice INV-2026-021", -60, "Label design, four products. Total INR 24,000.", true], ["email", "Sign-off email", -52, "\"All four labels are approved. Thank you.\"", true]],
    response: ["promise", "Meera Joshi", "We will clear this by the end of the week.", null, -6, -14] },
  { buyer: "Nova Retail", contact: "Sameer Khan", no: "INV-2026-035", amount: 18000, issued: -18, due: 12, what: "Festive campaign banners in ten sizes.", status: "confirmed",
    evidence: [["invoice", "Invoice INV-2026-035", -18, "Campaign banners, ten sizes. Total INR 18,000.", true]],
    response: ["confirm", "Sameer Khan", "Received, thank you.", null, null, -4] },
];
const nice = (n) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${d(n)}T00:00:00Z`));

for (const c of [...cases].reverse()) {
  const made = Math.min(c.due - 1, -3) - (c.status === "promise_missed" ? 0 : 1) , created = Math.max(made, c.issued);
  const row = ok(await db.from("payment_cases").insert({ supplier_id: user.id, supplier_name: "Apex Creative Studio", supplier_contact: "Demo Owner", supplier_email: email,
    buyer_name: c.buyer, buyer_contact: c.contact, invoice_number: c.no, invoice_date: d(c.issued), due_date: d(c.due), amount: c.amount, description: c.what,
    purchase_order_number: c.buyer.startsWith("Blue") ? "BP-1182" : null, reminder_message: c.reminder ?? null, late_interest_rate: c.rate ?? null, status: c.status, is_demo: true, created_at: at(created) }).select("*").single());
  ok(await db.from("evidence").insert(c.evidence.map(([type, title, when, extracted_text, buyer_visible]) => ({ case_id: row.id, type, title, evidence_date: d(when), extracted_text, buyer_visible, uploaded_at: at(created) }))));
  const log = [["supplier", "case_created", "Case created", at(created)], ...c.evidence.map((e) => ["supplier", "evidence_added", `Evidence added: ${e[1]} ${e[4] ? "(buyer can see it)" : "(private)"}`, at(created, 12)]), ["supplier", "link_shared", "Buyer link turned on", at(created, 13)]];
  if (c.response) {
    const [type, name, message, reason, promise, when] = c.response;
    ok(await db.from("buyer_responses").insert({ case_id: row.id, response_type: type, buyer_name: name, message, reason, promised_payment_date: promise === null ? null : d(promise), outstanding_at_response: c.amount, created_at: at(when, 15) }));
    log.push(["buyer", `buyer_${type}`, type === "promise" ? `${name} promised payment on ${nice(promise)}` : type === "confirm" ? `${name} confirmed the invoice details` : `${name} asked for information: ${reason.replaceAll("_", " ")}`, at(when, 15)]);
    if (promise !== null) {
      const missed = promise < 0;
      ok(await db.from("payment_commitments").insert({ case_id: row.id, promised_date: d(promise), commitment_status: missed ? "missed" : "active", created_at: at(when, 15) }));
      if (missed) log.push(["system", "promise_missed", `Promised date ${nice(promise)} passed without payment`, at(promise + 1, 0)]);
    }
  }
  ok(await db.from("activity_logs").insert(log.map(([actor_type, event_type, event_description, created_at]) => ({ case_id: row.id, actor_type, event_type, event_description, created_at }))));
  console.log(`${row.case_reference}  ${c.buyer}  ${c.status}`);
}
console.log(`\nDemo account ready. Sign in as ${email} with the password in DEMO_PASSWORD.`);
