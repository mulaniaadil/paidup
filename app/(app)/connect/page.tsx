import { NewKey, Revoke } from "@/components/connect";
import { CopyButton } from "@/components/copy";
import { Card, PageHeader } from "@/components/ui/card";
import { check } from "@/lib/errors";
import { shortMoment } from "@/lib/format";
import type { McpKey } from "@/lib/keys";
import { requireUser } from "@/lib/supabase/server";

export const metadata = { title: "Connect Claude" };
const PROMPTS: [string, string][] = [
  ["Create a case", "I finished a website redesign for Northstar Coffee. Invoice INV-2026-041 for ₹45,000 was issued on December 1, 2026 and due December 15, 2026. They confirmed on WhatsApp on December 12: \"Site looks great, everything is complete.\" They haven't paid. Create a payment case in PaidUp and draft a polite reminder."],
  ["See who promised to pay", "Which buyers have promised to pay me this week?"],
  ["Find what needs work", "Which of my invoices are overdue, and what should I do next on each one?"],
];
const Step = ({ n, title, children }: { n: number; title: string; children: React.ReactNode }) => (
  <li className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-3 border-t px-4 py-5 first:border-0 sm:px-5"><span className="fig grid size-6 place-items-center rounded-full border border-line-strong text-label font-medium">{n}</span><div><h2 className="text-section font-semibold leading-6">{title}</h2><div className="mt-1 text-muted">{children}</div></div></li>
);

export default async function Connect() {
  const { db, userId } = await requireUser();
  const keys = check(await db.from("mcp_keys").select("id,label,key_hint,created_at,last_used_at,revoked_at").eq("supplier_id", userId).order("created_at", { ascending: false })) as McpKey[];
  const active = keys.filter((k) => !k.revoked_at);
  return (
    <div className="space-y-6">
      <PageHeader title="Connect Claude" note="Claude reads your invoices and chats. PaidUp keeps the case, hosts the buyer page and tracks the dates." />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Card flush><ol>
          <Step n={1} title="Create your link"><p>This is the address Claude uses to reach your cases.</p><div className="mt-4 text-ink"><NewKey /></div></Step>
          <Step n={2} title="Add it in Claude"><p>Open Settings, then Connectors, and choose Add custom connector. Name it PaidUp, paste the link and add it. Leave the OAuth fields empty.</p></Step>
          <Step n={3} title="Ask for something"><p>Start a new chat, check PaidUp is switched on, and try one of these.</p>
            <ul className="mt-4 divide-y rounded-panel border text-ink">{PROMPTS.map(([title, text]) => <li key={title} className="flex items-start justify-between gap-4 p-3.5"><div className="min-w-0"><p className="font-medium">{title}</p><p className="mt-0.5 text-label text-muted">{text}</p></div><CopyButton text={text} variant="outline" size="sm" aria-label={`Copy: ${title}`} done="Prompt copied" /></li>)}</ul></Step>
        </ol></Card>
        <div className="space-y-6">
          <Card title="Active connections" flush>{active.length ? <ul className="divide-y">{active.map((k) => (
            <li key={k.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5"><div className="min-w-0"><p className="truncate font-medium">{k.label}</p><p className="text-label text-muted">Ends <span className="fig">{k.key_hint}</span>. {k.last_used_at ? `Used ${shortMoment(k.last_used_at)}` : "Not used yet"}</p></div><Revoke id={k.id} label={k.label} /></li>))}</ul>
            : <p className="p-5 text-muted">Nothing is connected yet.</p>}</Card>
          <Card title="What Claude can do"><ul className="space-y-2 text-muted">
            <li>Create cases, add evidence and draft reminders.</li><li>Edit details. The amount locks once the buyer agrees.</li><li>Get the buyer link and read the replies.</li><li>Log a date the buyer promised you.</li></ul>
            <p className="mt-4 border-t pt-4 text-muted">Only you can record money received, show a chat to the buyer, or close a case.</p></Card>
        </div>
      </div>
    </div>
  );
}
