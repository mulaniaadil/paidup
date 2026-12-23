"use client";
import { CircleCheck } from "lucide-react";
import { useEffect, useState } from "react";

const EVENT = "paidup:toast";
/** Confirms something that already worked. Errors stay next to the control that failed. */
export const toast = (message: string) => window.dispatchEvent(new CustomEvent(EVENT, { detail: message }));

export function Toaster() {
  const [message, setMessage] = useState<{ text: string; at: number } | null>(null);
  useEffect(() => {
    const show = (e: Event) => setMessage({ text: (e as CustomEvent<string>).detail, at: Date.now() });
    window.addEventListener(EVENT, show);
    return () => window.removeEventListener(EVENT, show);
  }, []);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 3500);
    return () => clearTimeout(t);
  }, [message]);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-20 z-[60] flex justify-center lg:bottom-6">
      {message && <p key={message.at} className="flex animate-rise items-center gap-2 rounded-control bg-ink px-3.5 py-2.5 text-body font-medium text-white shadow-pop"><CircleCheck className="size-4 text-[#8fd0bb]" />{message.text}</p>}
    </div>
  );
}
