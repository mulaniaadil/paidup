// Exercises every MCP tool with the official client against a running PaidUp.
//   npm run mcp:smoke -- "https://your-app/api/mcp/pu_..."
// It creates one case for "Smoke Test Buyer"; close or delete it afterwards.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const url = process.argv[2];
if (!url) { console.error("Pass the connection link from Settings."); process.exit(1); }
const client = new Client({ name: "paidup-smoke", version: "1.0.0" });
await client.connect(new StreamableHTTPClientTransport(new URL(url)));
let failed = 0;
const call = async (name, args = {}, { fails } = {}) => {
  const r = await client.callTool({ name, arguments: args });
  const text = r.content[0].text, good = !!r.isError === !!fails;
  if (!good) failed++;
  console.log(`${good ? "PASS" : "FAIL"}  ${name}${fails ? " (should refuse)" : ""}${r.isError || !good ? `: ${text}` : ""}`);
  try { return JSON.parse(text); } catch { return {}; }
};
const expect = (label, yes) => { if (!yes) failed++; console.log(`${yes ? "PASS" : "FAIL"}  ${label}`); };

const { tools } = await client.listTools();
expect(`${tools.length} tools listed`, tools.length === 9);
const day = (n) => new Date(Date.now() + 19800000 + n * 864e5).toISOString().slice(0, 10);
const base = { buyer_name: "Smoke Test Buyer", invoice_number: `SMOKE-${Date.now()}`, invoice_date: day(-20), due_date: day(-5), amount: 45000, description: "Website redesign",
  reminder_message: "Hi, could you confirm when we can expect payment?", late_interest_rate: 18 };
const made = await call("create_case", { ...base, evidence_items: [
  { type: "whatsapp", title: "Completion chat", extracted_text: "Looks good, all done!", buyer_visible: true }, { type: "invoice", title: "The invoice", buyer_visible: true }] });
const id = made.case?.case_reference;
expect("chat stays private even if marked visible", made.evidence?.find((e) => e.type === "whatsapp")?.buyer_visible === false);
expect("interest is calculated", Math.abs(made.case?.estimated_interest - 45000 * 0.18 * 5 / 365) < 0.01);
await call("create_case", { ...base }, { fails: true });
await call("create_case", { ...base, invoice_number: "Z", late_interest_rate: 500 }, { fails: true });
await call("create_case", { ...base, invoice_number: "X", due_date: "2026-02-31" }, { fails: true });
await call("create_case", { ...base, invoice_number: "Y", amount: -5 }, { fails: true });
await call("get_case", { case_id: id });
await call("get_case", { case_id: "PU-0" }, { fails: true });
expect("update persists", (await call("update_case", { case_id: id, buyer_contact: "Asha", notes: "Private" })).success);
await call("add_evidence", { case_id: id, type: "delivery_note", title: "Handover note" });
const link = await call("generate_share_link", { case_id: id });
const page = await fetch(link.buyer_link).then((r) => r.text());
expect("buyer page shows the invoice", page.includes("The invoice") && page.includes(base.invoice_number));
expect("buyer page hides private evidence and notes", !page.includes("Completion chat") && !page.includes("Handover note") && !page.includes(">Private<"));
expect("buyer page hides the reminder and interest", !page.includes("could you confirm when") && !/interest/i.test(page));
await call("record_promise", { case_id: id, promised_date: day(3), note: "By phone" });
await call("record_promise", { case_id: id, promised_date: day(-3) }, { fails: true });
await call("update_case", { case_id: id, amount: 1 }, { fails: true });
const week = await call("list_cases", { promised_from: day(0), promised_to: day(7) });
expect("promise found by date", week.cases?.some((c) => c.case_reference === id));
await call("get_buyer_responses", { case_id: id });
const sum = await call("get_payment_summary");
expect("summary includes the promise", sum.upcoming_commitments?.some((c) => c.case_reference === id));
await client.close();
console.log(failed ? `\n${failed} failed` : `\nAll passed. Test case: ${id}`);
process.exit(failed ? 1 : 0);
