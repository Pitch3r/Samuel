import { mailStatus, type MailStatus } from "@/lib/email";

const messages: Record<Exclude<MailStatus, "ready">, string> = {
  off: "Email notifications are off because SMTP is not configured. Submissions are still saved here. See the README to connect your mailbox.",
  refused:
    "Emails are not being sent because the mail server refused the website's password. Submissions are still saved here. Set SMTP_PASS in your hosting settings to the mailbox's current password.",
  unreachable:
    "Emails may not be going out because the mail server did not answer. Submissions are still saved here. If this message stays, check the SMTP settings in your hosting.",
};

/** Warns on the dashboard when enquiries would arrive without anyone being emailed. Shows nothing while email works. */
export async function EmailNotice() {
  const status = await mailStatus();
  if (status === "ready") return null;
  return <p className="rounded-xl bg-gold-tint px-4 py-3 text-sm text-navy ring-1 ring-gold/40">{messages[status]}</p>;
}
