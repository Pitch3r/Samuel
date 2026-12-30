import "server-only";
import nodemailer from "nodemailer";
import { fullAddress, site } from "@/config/site";
import { storedMailPassword } from "@/lib/mail-password";
import { escapeHtml } from "@/lib/request";

/** The mailbox the site signs in to. Empty when the mail server needs no sign-in. */
export function mailUser() {
  return process.env.SMTP_USER?.trim() ?? "";
}

/** The one saved in the dashboard wins over SMTP_PASS, which often brings a stray space or line break when pasted. */
function mailPassword() {
  return storedMailPassword() ?? process.env.SMTP_PASS?.trim() ?? "";
}

function smtpOptions(password: string) {
  const port = Number(process.env.SMTP_PORT ?? 465);
  return {
    host: process.env.SMTP_HOST?.trim(),
    port,
    secure: (process.env.SMTP_SECURE ?? (port === 465 ? "true" : "false")) === "true",
    auth: mailUser() ? { user: mailUser(), pass: password } : undefined,
  };
}

/** True once email can be sent: a server is set and, when it needs a sign-in, so is the password. */
export function emailConfigured() {
  return Boolean(process.env.SMTP_HOST?.trim()) && (!mailUser() || Boolean(mailPassword()));
}

export type MailStatus = "off" | "no-password" | "refused" | "unreachable" | "ready";

const MAIL_CHECK_MS = 5 * 60 * 1000;
let mailCheck: { at: number; password: string; status: Promise<MailStatus> } | undefined;

/**
 * Whether the mail server lets the site sign in, for the dashboard. The answer for a password is kept for five
 * minutes, so reloading the page with a wrong one does not look to the mail server like someone guessing it.
 */
export function mailStatus(): Promise<MailStatus> {
  if (!process.env.SMTP_HOST?.trim()) return Promise.resolve("off");
  const password = mailPassword();
  if (mailUser() && !password) return Promise.resolve("no-password");
  if (mailCheck?.password !== password || Date.now() - mailCheck.at > MAIL_CHECK_MS) {
    mailCheck = { at: Date.now(), password, status: tryMailPassword(password) };
  }
  return mailCheck.status;
}

/** Signs in to the mail server with this password, without saving it or sending anything. */
export async function tryMailPassword(password: string): Promise<"refused" | "unreachable" | "ready"> {
  const probe = nodemailer.createTransport({ ...smtpOptions(password), connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 8000 });
  try {
    await probe.verify();
    return "ready";
  } catch (error) {
    const { code, responseCode = 0 } = error as { code?: string; responseCode?: number };
    // A 4xx reply means "not now", for example after too many tries. It says nothing about the password.
    return code === "EAUTH" && (responseCode < 400 || responseCode >= 500) ? "refused" : "unreachable";
  } finally {
    probe.close();
  }
}

export function teamInbox() {
  return process.env.MAIL_TO?.trim() || site.contact.email;
}

/** Where academic enquiries go: MAIL_TO_ACADEMIC when set, otherwise PulseResearch's own inbox from the site config. */
export function academicInbox() {
  return process.env.MAIL_TO_ACADEMIC?.trim() || site.group.pulse.email || teamInbox();
}

export async function sendMail(message: {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
  headers?: Record<string, string>;
}) {
  if (!emailConfigured()) {
    console.info(`[mail] SMTP is not configured, so this email was not sent: "${message.subject}" to ${message.to}`);
    return { sent: false };
  }
  await nodemailer.createTransport(smtpOptions(mailPassword())).sendMail({
    from: process.env.MAIL_FROM?.trim() || `"${site.name}" <${site.contact.email}>`,
    ...message,
  });
  return { sent: true };
}

/** Proves the whole route to the team's inbox once the mail server has accepted a password. */
export function sendTestMail() {
  const line = "The website can now send email. New enquiries will arrive in this inbox, and the people who send them will get an acknowledgement.";
  return sendMail({
    to: teamInbox(),
    subject: "Your website can now send email",
    text: line,
    html: emailLayout({
      preheader: line,
      heading: "Email is working",
      body: `<p style="margin:0 0 14px;">${line}</p>`,
      cta: { label: "Open the dashboard", href: `${site.url}/admin` },
    }),
  });
}

/** Branded, table-based HTML email that renders in Outlook, Gmail and Apple Mail. */
export function emailLayout({
  preheader,
  heading,
  body,
  cta,
}: {
  preheader: string;
  heading: string;
  body: string;
  cta?: { label: string; href: string };
}) {
  const logo = `${site.url}/brand/logo-horizontal-reversed-800.png`;
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(heading)}</title></head>
<body style="margin:0;padding:0;background:#F6F8FB;font-family:Inter,Calibri,Arial,sans-serif;color:#1F2933;">
<span style="display:none!important;opacity:0;color:transparent;height:0;width:0;overflow:hidden;">${escapeHtml(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F8FB;padding:32px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E3E8EF;">
<tr><td style="background:#0B2447;padding:28px 36px;">
<img src="${logo}" width="190" alt="Primeresearch Consultants" style="display:block;border:0;width:190px;height:auto;">
</td></tr>
<tr><td style="height:4px;background:#E4AC3F;line-height:4px;font-size:0;">&nbsp;</td></tr>
<tr><td style="padding:36px 36px 8px;">
<h1 style="margin:0 0 16px;font-family:'Plus Jakarta Sans',Arial,sans-serif;font-size:24px;line-height:1.25;color:#0B2447;">${escapeHtml(heading)}</h1>
<div style="font-size:15px;line-height:1.65;color:#1F2933;">${body}</div>
${
  cta
    ? `<p style="margin:28px 0 8px;"><a href="${cta.href}" style="display:inline-block;background:#2B67C5;color:#FFFFFF;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:999px;font-family:'Plus Jakarta Sans',Arial,sans-serif;">${escapeHtml(cta.label)}</a></p>`
    : ""
}
</td></tr>
<tr><td style="padding:28px 36px 32px;">
<p style="margin:0;border-top:1px solid #E3E8EF;padding-top:20px;font-size:12px;line-height:1.6;color:#5B6B7F;">
${escapeHtml(site.name)} · ${escapeHtml(site.tagline)}<br>
${escapeHtml(fullAddress)} · ${escapeHtml(site.contact.phone)}<br>
${escapeHtml(site.legal.line)}
</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

export function fieldsTable(rows: { label: string; value: string }[]) {
  const cells = rows
    .map(
      (row) =>
        `<tr><td style="padding:10px 12px;border-bottom:1px solid #E3E8EF;width:38%;vertical-align:top;font-weight:600;color:#0B2447;font-size:13px;">${escapeHtml(row.label)}</td><td style="padding:10px 12px;border-bottom:1px solid #E3E8EF;vertical-align:top;font-size:14px;white-space:pre-wrap;">${escapeHtml(row.value)}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E3E8EF;border-radius:12px;border-collapse:separate;overflow:hidden;margin-top:12px;">${cells}</table>`;
}

export function fieldsText(rows: { label: string; value: string }[]) {
  return rows.map((row) => `${row.label}: ${row.value}`).join("\n");
}
