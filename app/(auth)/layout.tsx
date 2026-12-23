import { DateRail, Logo } from "@/components/bits";
import { addDays, today } from "@/lib/format";
/** The example dates are relative to today, so this must not be fixed at build time. */
export const dynamic = "force-dynamic";
const STEPS = [["Claude reads the proof", "Give it the invoice, the delivery note and the chat. It sends the facts to PaidUp."], ["You check the case", "Edit anything, and choose what the buyer is allowed to see."], ["The buyer answers", "One link, three choices: confirm it, say what's missing, or promise a date."]];
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const now = today();
  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <div className="flex flex-col px-5 py-6 sm:px-10"><Logo /><div className="mx-auto my-auto w-full max-w-sm py-10">{children}</div></div>
      <div className="hidden flex-col justify-center border-l bg-sidebar px-14 py-12 lg:flex xl:px-20"><div className="max-w-lg">
        <p className="text-[2.5rem] font-semibold text-balance leading-[1.08] tracking-[-0.035em]">Payment clarity, without the chase.</p>
        <div className="mt-9 rounded-panel border bg-surface p-5 pb-4"><DateRail invoiceDate={addDays(now, -20)} dueDate={addDays(now, -6)} promised={addDays(now, 5)} /></div>
        <dl className="mt-9 space-y-5">{STEPS.map(([title, text]) => <div key={title}><dt className="text-section font-semibold">{title}</dt><dd className="mt-0.5 text-muted">{text}</dd></div>)}</dl>
      </div></div>
    </main>
  );
}
