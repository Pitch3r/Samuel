import { describe, expect, it } from "vitest";
import { bareDomainRedirect } from "@/config/bare-domain";

describe("one address for the whole site", () => {
  it("sends the address without www to the main one, and never redirects the main one", () => {
    const [rule] = bareDomainRedirect("https://www.example.co.zm");
    expect(rule).toMatchObject({ source: "/:path*", destination: "https://www.example.co.zm/:path*", permanent: true });
    const [host] = rule!.has;
    const [original] = rule!.missing;
    expect("example.co.zm").toMatch(new RegExp(`^${host!.value}$`));
    expect("www.example.co.zm").not.toMatch(new RegExp(`^${host!.value}$`));
    expect(original).toMatchObject({ type: "header", key: "x-forwarded-host" });
    expect("www.example.co.zm").toMatch(new RegExp(`^${original!.value}$`));
  });

  it("does nothing for an address that does not start with www", () => {
    expect(bareDomainRedirect("http://localhost:3000")).toEqual([]);
    expect(bareDomainRedirect(undefined)).toEqual([]);
  });
});
