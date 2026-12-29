import { afterEach, describe, expect, it, vi } from "vitest";
import { emailConfigured } from "@/lib/email";

afterEach(() => vi.unstubAllEnvs());

describe("emailConfigured", () => {
  it("counts a mailbox without its password as not ready", () => {
    vi.stubEnv("SMTP_HOST", "smtp.example.com");
    vi.stubEnv("SMTP_USER", "info@example.com");
    vi.stubEnv("SMTP_PASS", "");
    expect(emailConfigured()).toBe(false);
    vi.stubEnv("SMTP_PASS", "a-mailbox-password");
    expect(emailConfigured()).toBe(true);
  });

  it("needs a server, and accepts one that has no sign-in", () => {
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("SMTP_PASS", "");
    vi.stubEnv("SMTP_HOST", "");
    expect(emailConfigured()).toBe(false);
    vi.stubEnv("SMTP_HOST", "smtp.example.com");
    expect(emailConfigured()).toBe(true);
  });
});
