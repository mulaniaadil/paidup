import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

const control = "w-full rounded-control border border-line-strong bg-surface px-3 text-base transition-colors placeholder:text-faint hover:border-faint focus:border-accent focus:outline-2 focus:outline-offset-0 focus:outline-accent/25 user-invalid:border-bad disabled:bg-canvas disabled:text-muted sm:text-body [&[readonly]]:bg-canvas [&[readonly]]:hover:border-line-strong";
export const Input = ({ className, ...p }: ComponentProps<"input">) => <input className={cn(control, "h-10 sm:h-9", className)} {...p} />;
export const Textarea = ({ className, ...p }: ComponentProps<"textarea">) => <textarea rows={3} className={cn(control, "py-2", className)} {...p} />;
export const Select = ({ className, ...p }: ComponentProps<"select">) => <select className={cn(control, "h-10 sm:h-9", className)} {...p} />;
export function Field({ label, hint, optional, className, children }: { label: string; hint?: ReactNode; optional?: boolean; className?: string; children: ReactNode }) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className="mb-1.5 flex justify-between gap-2 text-label font-medium">{label}{optional && <span className="font-normal text-muted">Optional</span>}</span>
      {children}
      {hint && <span className="mt-1.5 block text-label text-muted">{hint}</span>}
    </label>
  );
}
