import type { Metadata } from "next";
import "@fontsource-variable/ibm-plex-sans";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";
import { Toaster } from "@/components/toast";

export const metadata: Metadata = {
  title: { default: "PaidUp", template: "%s · PaidUp" },
  description: "Turn scattered payment proof into one clear page your buyer can answer.",
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Extensions such as Grammarly add attributes to <body> before React loads. This ignores only that tag.
  return <html lang="en"><body suppressHydrationWarning>{children}<Toaster /></body></html>;
}
