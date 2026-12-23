import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** A bordered group. Use it only when the contents belong together. */
export function Card({ title, note, action, children, className, flush, id }: { title?: ReactNode; note?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; flush?: boolean; id?: string }) {
  return (
    <section id={id} className={cn("min-w-0 overflow-hidden rounded-panel border bg-surface", className)}>
      {title && <header className="flex min-h-12 items-center justify-between gap-3 border-b px-4 py-2 sm:px-5">
        <div className="min-w-0"><h2 className="text-section font-semibold">{title}</h2>{note && <p className="text-label text-muted">{note}</p>}</div>{action}</header>}
      <div className={flush ? undefined : "p-4 sm:p-5"}>{children}</div>
    </section>
  );
}
export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="px-5 py-9 text-center"><p className="font-medium">{title}</p>{children && <p className="mx-auto mt-1 max-w-sm text-muted">{children}</p>}{action && <div className="mt-4 flex justify-center gap-2">{action}</div>}</div>;
}
export function PageHeader({ title, note, eyebrow, children }: { title: ReactNode; note?: ReactNode; eyebrow?: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">{eyebrow && <div className="mb-1.5 text-label text-muted">{eyebrow}</div>}<h1 className="text-title font-semibold">{title}</h1>{note && <div className="mt-1 text-muted">{note}</div>}</div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}
