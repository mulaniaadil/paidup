import Link from "next/link";
import { Logo } from "@/components/bits";
import { buttonClass } from "@/components/ui/button";
export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 p-6">
      <Logo /><h1 className="text-title font-semibold">We can&apos;t find that page</h1>
      <p className="text-muted">The address may be wrong, or the case may have been deleted.</p>
      <Link href="/dashboard" className={buttonClass("outline", "w-fit")}>Go to dashboard</Link>
    </main>
  );
}
