import type { NextConfig } from "next";
import { bareDomainRedirect } from "./src/config/bare-domain";

const isProduction = process.env.NODE_ENV === "production";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
  ...(isProduction
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  // Set NEXT_OUTPUT=standalone for Docker or VPS images (see README).
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  poweredByHeader: false,
  reactStrictMode: true,
  images: {
    formats: ["image/avif", "image/webp"],
  },
  // Files read at runtime that the file tracer cannot see on its own.
  outputFileTracingIncludes: {
    "/**/opengraph-image*": ["./assets/**/*"],
  },
  async redirects() {
    return [
      ...bareDomainRedirect(process.env.NEXT_PUBLIC_SITE_URL),
      { source: "/tools", destination: "/tools/sample-size-calculator", permanent: false },
      { source: "/request-a-proposal", destination: "/start-a-project", permanent: true },
      // Short addresses for print and conversation, pointing at the group's academic company.
      { source: "/academic", destination: "/pulseresearch", permanent: true },
      { source: "/pulse", destination: "/pulseresearch", permanent: true },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/admin/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default nextConfig;
