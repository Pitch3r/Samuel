import { afterEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../../next.config";

const redirects = async (siteUrl: string) => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", siteUrl);
  return (await nextConfig.redirects!()).filter((rule) => rule.source === "/:path*");
};

afterEach(() => vi.unstubAllEnvs());

describe("one address for the whole site", () => {
  it("sends the address without www to the main one, and never redirects the main one", async () => {
    const [rule] = await redirects("https://www.example.co.zm");
    expect(rule).toMatchObject({ destination: "https://www.example.co.zm/:path*", permanent: true });
    const [host] = rule!.has!;
    const [original] = rule!.missing!;
    expect("example.co.zm").toMatch(new RegExp(`^${host!.value}$`));
    expect("www.example.co.zm").not.toMatch(new RegExp(`^${host!.value}$`));
    expect(original).toMatchObject({ type: "header", key: "x-forwarded-host" });
    expect("www.example.co.zm").toMatch(new RegExp(`^${original!.value}$`));
  });

  it("does nothing for an address that does not start with www", async () => {
    expect(await redirects("http://localhost:3000")).toEqual([]);
    expect(await redirects("")).toEqual([]);
  });
});
