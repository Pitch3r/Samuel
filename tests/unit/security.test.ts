import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "@/lib/csv";
import { renderMarkdown } from "@/lib/markdown";
import { rateLimit, resetRateLimits } from "@/lib/rate-limit";
import { clientIp, createReference, describeProxies, escapeHtml, forwardedChain } from "@/lib/request";
import { looksLikeSpam, minFillTime } from "@/lib/spam";

describe("rateLimit", () => {
  it("allows the limit, then blocks with a retry time", () => {
    resetRateLimits();
    const key = "test:1.2.3.4";
    for (let i = 0; i < 3; i++) expect(rateLimit(key, { limit: 3, windowMs: 60_000 }).ok).toBe(true);
    const blocked = rateLimit(key, { limit: 3, windowMs: 60_000 });
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThan(0);
    expect(rateLimit("test:other", { limit: 3, windowMs: 60_000 }).ok).toBe(true);
  });
});

describe("rateLimit memory", () => {
  it("keeps a busy shared key when a flood of new keys arrives", () => {
    resetRateLimits();
    rateLimit("login:all", { limit: 1000, windowMs: 60_000 });
    for (let i = 0; i < 10_500; i++) {
      rateLimit(`flood:${i}`, { limit: 5, windowMs: 60_000 });
      if (i % 1000 === 0) rateLimit("login:all", { limit: 1000, windowMs: 60_000 });
    }
    // The shared key was used recently, so it survived and still counts its earlier hits.
    let blockedAfter = 0;
    for (let i = 0; i < 1000; i++) {
      if (!rateLimit("login:all", { limit: 1000, windowMs: 60_000 }).ok) {
        blockedAfter = i;
        break;
      }
    }
    expect(blockedAfter).toBeGreaterThan(0);
    expect(blockedAfter).toBeLessThan(1000 - 10);
    resetRateLimits();
  });
});

describe("spam checks", () => {
  it("flags a filled honeypot", () => {
    expect(looksLikeSpam({ company_website: "http://spam.example" }, 3000)).toBe(true);
  });

  it("flags forms sent faster than a person could fill them", () => {
    expect(looksLikeSpam({ fillMs: 500 }, 3000)).toBe(true);
    expect(looksLikeSpam({ fillMs: 8000 }, 3000)).toBe(false);
    expect(looksLikeSpam({}, 3000)).toBe(false);
    expect(looksLikeSpam({ fillMs: 10 }, 0)).toBe(false);
  });

  it("can be relaxed by environment for automated tests", () => {
    process.env.FORM_MIN_FILL_MS = "0";
    expect(minFillTime(3000)).toBe(0);
    delete process.env.FORM_MIN_FILL_MS;
    expect(minFillTime(3000)).toBe(3000);
  });
});

describe("request helpers", () => {
  it("creates readable references", () => {
    expect(createReference(new Date("2026-10-01T10:00:00Z"))).toMatch(/^PRC-2610-[A-HJ-NP-Z2-9]{5}$/);
  });

  it("takes the visitor's IP from the entry the proxy added, not one the visitor can fake", () => {
    // A visitor sends a made-up address; the proxy appends the real one.
    expect(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 41.72.1.2" }))).toBe("41.72.1.2");
    expect(clientIp(new Headers({ "x-forwarded-for": "41.72.1.2" }))).toBe("41.72.1.2");
    process.env.TRUSTED_PROXY_HOPS = "2";
    expect(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 41.72.1.2, 10.0.0.1" }))).toBe("41.72.1.2");
    delete process.env.TRUSTED_PROXY_HOPS;
    expect(clientIp(new Headers({ "x-real-ip": "41.72.9.9" }))).toBe("41.72.9.9");
    expect(clientIp(new Headers())).toBe("unknown");
  });

  it("shows how the visitor's address was worked out without revealing any address", () => {
    const chain = "203.0.113.7, 41.72.1.2, 203.0.113.7, 41.72.1.2, 10.0.0.1";
    expect(forwardedChain(new Headers({ "x-forwarded-for": chain }))).toHaveLength(5);
    // With the default, the app would use its own proxy's address (C) for every visitor.
    expect(describeProxies(new Headers({ "x-forwarded-for": chain }))).toEqual({ addresses: "ABABC", visitor: "C" });
    process.env.TRUSTED_PROXY_HOPS = "2";
    expect(describeProxies(new Headers({ "x-forwarded-for": chain }))).toEqual({ addresses: "ABABC", visitor: "B" });
    delete process.env.TRUSTED_PROXY_HOPS;
    expect(describeProxies(new Headers())).toEqual({ addresses: "", visitor: null });
    expect(describeProxies(new Headers({ "x-forwarded-for": Array(200).fill("41.72.1.2").join(",") })).addresses).toBe("A".repeat(26));
  });

  it("escapes HTML for emails", () => {
    expect(escapeHtml(`<script>alert("x")</script> & 'y'`)).toBe("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;");
  });
});

describe("csv", () => {
  it("quotes commas, quotes and new lines", () => {
    expect(csvCell('He said "hi", then left\nlater')).toBe('"He said ""hi"", then left\nlater"');
  });

  it("neutralises spreadsheet formulas", () => {
    expect(csvCell("=HYPERLINK(\"http://evil\")")).toBe(`"'=HYPERLINK(""http://evil"")"`);
    expect(csvCell("+260 97")).toBe("'+260 97");
    expect(toCsv(["a", "b"], [[1, ["x", "y"]]])).toBe("a,b\r\n1,x; y");
  });
});

describe("renderMarkdown", () => {
  it("strips scripts and event handlers", () => {
    const { html } = renderMarkdown('Hello <script>alert(1)</script><img src=x onerror="alert(1)"> [x](javascript:alert(1))');
    expect(html).not.toContain("<script");
    expect(html).not.toContain("onerror");
    expect(html).not.toContain("javascript:");
  });

  it("adds heading anchors and collects the contents list", () => {
    const { html, headings } = renderMarkdown("## First part\n\nText\n\n## Second & last\n\nMore");
    expect(headings).toEqual([
      { id: "first-part", text: "First part" },
      { id: "second-last", text: "Second & last" },
    ]);
    expect(html).toContain('<h2 id="first-part">');
  });

  it("lets email links wrap between the parts of the address, never inside a word", () => {
    const { html } = renderMarkdown("Write to info@primeresearchconsultants.co.zm or [call us](tel:+260970304143).");
    expect(html).toMatch(/<a [^>]*href="mailto:info@primeresearchconsultants\.co\.zm">info@<wbr>primeresearchconsultants<wbr>\.co\.zm<\/a>/);
    expect(html).toContain('<a href="tel:+260970304143">call us</a>');
  });

  it("wraps tables for horizontal scrolling and opens external links safely", () => {
    const { html } = renderMarkdown("| A | B |\n| --- | --- |\n| 1 | 2 |\n\n[site](https://example.com)");
    expect(html).toContain('<div class="table-wrap"><table>');
    expect(html).toContain('rel="noopener noreferrer"');
  });
});

describe("metaDescription", async () => {
  const { metaDescription } = await import("@/lib/utils");
  it("keeps short text whole and trims long text near 160 characters", () => {
    expect(metaDescription("A short summary.")).toBe("A short summary.");
    const long = "First sentence that is reasonably long and descriptive for testing purposes here. Second sentence that pushes the total well beyond the limit of one hundred and sixty characters.";
    const result = metaDescription(long);
    expect(result.length).toBeLessThanOrEqual(160);
    expect(result.length).toBeGreaterThan(100);
  });
});

describe("cn", async () => {
  const { cn } = await import("@/lib/utils");
  it("keeps brand type sizes alongside colours", () => {
    expect(cn("text-h1 text-white")).toBe("text-h1 text-white");
    expect(cn("text-lead text-slate")).toBe("text-lead text-slate");
    expect(cn("text-h2", "text-h3")).toBe("text-h3");
  });
});
