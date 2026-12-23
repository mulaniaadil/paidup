"use client";
import { Button } from "@/components/ui/button";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto grid min-h-[60dvh] max-w-md content-center gap-4 p-6">
      <h1 className="text-title font-semibold">This page didn&apos;t load</h1>
      <p className="text-muted">Nothing was lost. Try again, and if it keeps happening, check back in a few minutes.</p>
      <Button onClick={reset} className="w-fit">Try again</Button>
    </main>
  );
}
