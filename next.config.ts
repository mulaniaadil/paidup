import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  // Vercel rejects request bodies above 4.5 MB, so uploads are capped below that.
  experimental: { serverActions: { bodySizeLimit: "4.4mb" } },
  async headers() {
    const base = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    ];
    return [
      { source: "/:path*", headers: base },
      // Buyer links carry a secret token: never leak it in a referrer or a search index.
      { source: "/p/:path*", headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
        { key: "Cache-Control", value: "private, no-store" },
      ] },
    ];
  },
};
export default config;
