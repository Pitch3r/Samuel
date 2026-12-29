import type { NextConfig } from "next";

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

/**
 * One address for the whole site: when NEXT_PUBLIC_SITE_URL starts with www, the same address
 * without www goes there. Hosts that rewrite the Host header put the original in
 * X-Forwarded-Host, so a request that already used www is never redirected.
 */
function bareDomainRedirect() {
  const url = process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL) : null;
  if (!url?.hostname.startsWith("www.")) return [];
  const pattern = (host: string) => host.replaceAll(".", "\\.");
  return [
    {
      source: "/:path*",
      has: [{ type: "host" as const, value: pattern(url.hostname.slice(4)) }],
      missing: [{ type: "header" as const, key: "x-forwarded-host", value: pattern(url.hostname) }],
      destination: `${url.origin}/:path*`,
      permanent: true,
    },
  ];
}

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
      ...bareDomainRedirect(),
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
