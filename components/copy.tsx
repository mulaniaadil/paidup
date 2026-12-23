"use client";
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "./toast";
import { Button } from "./ui/button";

export function CopyButton({ text, label = "Copy", done = "Copied", ...p }: { text: string; label?: string; done?: string } & Omit<React.ComponentProps<typeof Button>, "onClick" | "children">) {
  const [copied, setCopied] = useState(false);
  return (
    <Button {...p} onClick={async () => {
      try { await navigator.clipboard.writeText(text); } catch { return toast("Your browser blocked copying. Select the text and copy it."); }
      setCopied(true); toast(done); setTimeout(() => setCopied(false), 2000);
    }}>{copied ? <Check /> : <Copy />}{label}</Button>
  );
}
