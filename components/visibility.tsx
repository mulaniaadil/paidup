import { Eye, Lock } from "lucide-react";
import { cn } from "@/lib/cn";

/** Both states are always on screen, so nobody has to work out what a toggle would do. */
export function Visibility({ visible, onChange, disabled, label }: { visible: boolean; onChange: (v: boolean) => void; disabled?: boolean; label: string }) {
  const option = (value: boolean, text: string, Icon: typeof Eye) => (
    <button type="button" aria-pressed={visible === value} disabled={disabled} onClick={() => visible !== value && onChange(value)}
      className={cn("inline-flex h-9 items-center gap-1.5 rounded-[5px] px-2.5 text-label font-medium text-muted transition-colors hover:text-ink disabled:opacity-60 lg:h-7",
        visible === value && (value ? "bg-accent text-white hover:text-white" : "bg-surface text-ink shadow-[0_0_0_1px_var(--color-line-strong)]"))}><Icon className="size-3.5" />{text}</button>
  );
  return <div role="group" aria-label={label} className="inline-flex shrink-0 gap-0.5 rounded-control bg-canvas p-0.5">{option(false, "Private", Lock)}{option(true, "Buyer can see", Eye)}</div>;
}
