/**
 * One address for the whole site: when the site's address starts with www, the same address
 * without www redirects there. Hosts that rewrite the Host header put the original in
 * X-Forwarded-Host, so a request that already used www is never redirected.
 */
export function bareDomainRedirect(siteUrl: string | undefined) {
  const url = siteUrl ? new URL(siteUrl) : null;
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
