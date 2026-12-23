"use client";
import { FileStack, LayoutList, LogOut, Plug, Plus, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/actions";
import { cn } from "@/lib/cn";
import { Logo } from "./bits";
import { buttonClass } from "./ui/button";

const links = [["/dashboard", "Overview", LayoutList], ["/cases", "Cases", FileStack], ["/connect", "Connect Claude", Plug], ["/settings", "Settings", Settings]] as const;

export function Nav({ business, person }: { business: string; person: string }) {
  const path = usePathname();
  const on = (href: string) => path.startsWith(href);
  return (
    <>
      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r bg-sidebar px-3 pb-3 pt-5 lg:flex">
        <Link href="/dashboard" className="w-fit rounded-control px-2"><Logo /></Link>
        <Link href="/cases/new" className={buttonClass("outline", "mt-6 w-full justify-start px-2.5")}><Plus />New case</Link>
        <nav className="mt-4 space-y-0.5" aria-label="Main">{links.map(([href, label, Icon]) => (
          <Link key={href} href={href} aria-current={on(href) ? "page" : undefined}
            className={cn("flex h-8 items-center gap-2.5 rounded-control px-2.5 font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink", on(href) && "bg-ink/[0.07] text-ink")}>
            <Icon className={cn("size-4", on(href) ? "text-accent" : "text-faint")} />{label}</Link>))}</nav>
        <div className="mt-auto flex items-center gap-2 border-t border-line-strong/70 pt-3">
          <div className="min-w-0 flex-1 px-2"><p className="truncate font-medium">{business}</p>{person && <p className="truncate text-label text-muted">{person}</p>}</div>
          <form action={signOut}><button aria-label="Sign out" title="Sign out" className="grid size-8 place-items-center rounded-control text-muted transition-colors hover:bg-ink/5 hover:text-ink"><LogOut className="size-4" /></button></form>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-canvas px-4 lg:hidden">
        <Link href="/dashboard"><Logo /></Link>
        <Link href="/cases/new" className={buttonClass("primary", "", "sm")}><Plus />New case</Link>
      </header>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Main">
        {links.map(([href, label, Icon]) => (
          <Link key={href} href={href} aria-current={on(href) ? "page" : undefined} className={cn("flex h-14 flex-col items-center justify-center gap-1 text-meta font-medium text-muted", on(href) && "text-ink")}>
            <Icon className={cn("size-5", on(href) ? "text-accent" : "text-faint")} />{label.split(" ")[0]}</Link>))}
      </nav>
    </>
  );
}
