"use client";
import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";

export function Dialog({ open, onOpenChange, trigger, title, description, children }: {
  open: boolean; onOpenChange: (v: boolean) => void; trigger?: ReactNode; title: string; description?: string; children: ReactNode;
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <D.Trigger asChild>{trigger}</D.Trigger>}
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 animate-fade bg-ink/40" />
        {/* A sheet at the bottom on phones, centred on larger screens. */}
        <D.Content {...(description ? {} : { "aria-describedby": undefined })}
          className="fixed inset-x-0 bottom-0 z-50 max-h-[90dvh] overflow-y-auto animate-rise rounded-t-xl bg-surface p-5 shadow-pop sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-panel sm:p-6">
          <D.Title className="pr-10 text-lg font-semibold tracking-tight">{title}</D.Title>
          {description && <D.Description className="mt-1.5 text-body text-muted">{description}</D.Description>}
          <D.Close aria-label="Close" className="absolute right-3 top-3 grid size-10 place-items-center rounded-control text-muted hover:bg-canvas hover:text-ink"><X className="size-5" /></D.Close>
          <div className="mt-5">{children}</div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
