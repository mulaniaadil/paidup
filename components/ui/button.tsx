import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

const variants = {
  primary: "bg-accent text-white hover:bg-accent-dark active:bg-ink",
  outline: "border border-line-strong bg-surface hover:border-faint hover:bg-wash active:bg-canvas",
  ghost: "text-muted hover:bg-ink/5 hover:text-ink",
  danger: "border border-line-strong bg-surface text-bad hover:border-bad/40 hover:bg-bad-soft",
};
const sizes = { sm: "h-8 px-2.5 text-label", md: "h-9 px-3.5 text-body", lg: "h-12 px-5 text-base" };
type Look = { variant?: keyof typeof variants; size?: keyof typeof sizes };
export const buttonClass = (variant: keyof typeof variants = "primary", className?: string, size: keyof typeof sizes = "md") =>
  cn("inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-control font-medium transition-colors disabled:pointer-events-none disabled:opacity-55 [&_svg]:size-4 [&_svg]:shrink-0 max-lg:min-h-10", sizes[size], variants[variant], className);
export function Button({ variant, size, className, type = "button", ...props }: ComponentProps<"button"> & Look) {
  return <button type={type} className={buttonClass(variant, className, size)} {...props} />;
}
