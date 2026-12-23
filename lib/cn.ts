import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/** Our own type sizes must be known here, or a later text colour would remove them. */
const merge = extendTailwindMerge({ extend: { theme: { text: ["meta", "label", "body", "section", "title", "figure", "amount"] } } });
export const cn = (...v: ClassValue[]) => merge(clsx(v));
