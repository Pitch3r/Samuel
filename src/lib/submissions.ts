import "server-only";
import { after } from "next/server";
import type { z } from "zod";
import { site } from "@/config/site";
import { getDb, schema } from "@/lib/db";
import { academicInbox, emailLayout, fieldsTable, fieldsText, sendMail, teamInbox } from "@/lib/email";
import { rateLimit } from "@/lib/rate-limit";
import { looksLikeSpam, minFillTime } from "@/lib/spam";
import { clientIp, createReference, escapeHtml, hashIp } from "@/lib/request";
import { describePayload, isAcademicSubmission, kindLabels, messageFor, subjectFor } from "@/lib/submission-fields";
import { fieldErrorsFrom, type ApiResult, type SubmissionKind } from "@/lib/validation";

const MAX_BODY_BYTES = 60_000;

export function json(result: ApiResult, status = 200, headers?: Record<string, string>) {
  return Response.json(result, { status, headers });
}

/** Parse a JSON body defensively: size cap, content type and syntax. */
export async function readJson(request: Request): Promise<{ ok: true; data: unknown } | { ok: false; response: Response }> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) {
    return { ok: false, response: json({ ok: false, error: "bad_request", message: "Expected a JSON request." }, 415) };
  }
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BODY_BYTES) {
    return { ok: false, response: json({ ok: false, error: "bad_request", message: "That submission is too large." }, 413) };
  }
  try {
    const text = await readCapped(request, MAX_BODY_BYTES);
    if (text === null) {
      return { ok: false, response: json({ ok: false, error: "bad_request", message: "That submission is too large." }, 413) };
    }
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return { ok: false, response: json({ ok: false, error: "bad_request", message: "We could not read that submission." }, 400) };
  }
}

/**
 * Reads the body but stops as soon as it passes the limit, so a request sent without a
 * Content-Length (chunked) cannot make the server hold an unbounded body in memory.
 */
async function readCapped(request: Request, limit: number): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function stripMeta<T extends Record<string, unknown>>(data: T) {
  const rest: Record<string, unknown> = { ...data };
  delete rest.company_website;
  delete rest.fillMs;
  delete rest.consent;
  return rest;
}

/** Students and academics hear from PulseResearch, the group's academic company, not from Primeresearch. */
function academicAcknowledgement() {
  const pulse = site.group.pulse;
  const reach = [pulse.email && `email ${pulse.email}`, pulse.whatsapp && `send a WhatsApp message to ${pulse.phone}`].filter(Boolean);
  return {
    heading: `Your enquiry is with ${pulse.name}`,
    lines: [
      `Thank you for getting in touch. Academic work in the Primeresearch group is handled by ${pulse.name}, our academic company, who will reply within one working day.`,
      "They will suggest the support that fits your project and explain what it involves.",
      ...(reach.length ? [`If you would like to talk sooner, you can ${reach.join(" or ")}.`] : []),
    ],
  };
}

/** "Dear Chanda" when the first word looks like a name; a plain "Hello" for anything else, such as a link. */
function greetingFor(name: string) {
  const first = name.trim().split(/\s+/)[0] ?? "";
  return /^[\p{L}][\p{L}'-]{0,39}$/u.test(first) ? `Dear ${first}` : "Hello";
}

const acknowledgements: Record<SubmissionKind, { heading: string; lines: string[] }> = {
  contact: {
    heading: "We have received your enquiry",
    lines: ["A researcher will read your message and reply within one working day."],
  },
  proposal: {
    heading: "Your proposal request is with us",
    lines: [
      "A researcher will review your brief and contact you within one working day to arrange a short scoping conversation.",
      "After that call we will send a written proposal with a clear method, workplan and transparent budget.",
    ],
  },
  training: {
    heading: "Thank you for your training enquiry",
    lines: ["We will be in touch within one working day with dates, a course outline and a quote for your group."],
  },
  careers: {
    heading: "Thank you for applying to our field network",
    lines: [
      "We review applications as new studies are planned and will contact you when there is a suitable opportunity in your area.",
      "There is no need to apply again; we keep your details on file in line with our privacy notice.",
    ],
  },
};

async function notify(kind: SubmissionKind, reference: string, record: { name: string; email: string; phone: string; organisation: string }, payload: Record<string, unknown>) {
  const rows = [
    { label: "Reference", value: reference },
    { label: "Name", value: record.name },
    { label: "Email", value: record.email },
    ...(record.phone ? [{ label: "Phone", value: record.phone }] : []),
    ...(record.organisation ? [{ label: "Organisation", value: record.organisation }] : []),
    ...describePayload(payload),
  ];
  const adminUrl = `${site.url}/admin/submissions`;
  const academic = isAcademicSubmission(kind, payload);

  const team = sendMail({
    to: academic ? academicInbox() : teamInbox(),
    replyTo: record.email,
    subject: `${academic ? `[${site.group.pulse.name}] ` : ""}[${kindLabels[kind]}] ${subjectFor(kind, payload)} from ${record.name} (${reference})`,
    text: `${kindLabels[kind]} received via the website.\n\n${fieldsText(rows)}\n\nManage it in the dashboard: ${adminUrl}`,
    html: emailLayout({
      preheader: `${kindLabels[kind]} from ${record.name}`,
      heading: `New ${kindLabels[kind].toLowerCase()}`,
      body: `<p style="margin:0 0 8px;">Received via the website. Reply directly to this email to respond to ${escapeHtml(record.name)}.</p>${fieldsTable(rows)}`,
      cta: { label: "Open the dashboard", href: adminUrl },
    }),
  });

  const ack = academic ? academicAcknowledgement() : acknowledgements[kind];
  const signOff = academic
    ? `${site.group.pulse.name}, part of the Primeresearch group\n${[site.group.pulse.email, site.group.pulse.phone].filter(Boolean).join(" · ")}`
    : `${site.name}\n${site.contact.email} · ${site.contact.phone}`;
  // The acknowledgement goes to whatever address was typed in, so it carries only fixed wording and the
  // reference: nothing the sender wrote is repeated, and an hourly cap stops it being used to mass-mail.
  const greeting = greetingFor(record.name);
  const visitor = rateLimit("acknowledgements", { limit: 120, windowMs: 60 * 60 * 1000 }).ok
    ? sendMail({
        to: record.email,
        subject: `${ack.heading} (${reference})`,
        text: `${greeting},\n\n${ack.lines.join("\n\n")}\n\nYour reference is ${reference}.\n\n${signOff}`,
        html: emailLayout({
          preheader: `Reference ${reference}. ${ack.lines[0]}`,
          heading: ack.heading,
          body: `<p style="margin:0 0 14px;">${escapeHtml(greeting)},</p>${ack.lines
            .map((line) => `<p style="margin:0 0 14px;">${escapeHtml(line)}</p>`)
            .join("")}<p style="margin:0 0 14px;">Your reference is <strong>${reference}</strong>.</p>`,
        }),
      })
    : Promise.reject(new Error("Hourly acknowledgement limit reached; the visitor was not emailed."));

  const results = await Promise.allSettled([team, visitor]);
  for (const result of results) {
    if (result.status === "rejected") console.error("[mail] failed to send", result.reason);
  }
  return results[0]?.status === "fulfilled" && results[0].value.sent;
}

/**
 * Shared pipeline for every public form: rate limit, parse, validate, spam
 * check, store, then email the team and the visitor after responding.
 */
export async function handleSubmission<S extends z.ZodType<Record<string, unknown> & { name: string; email: string }>>(
  request: Request,
  { kind, schema: inputSchema, minFillMs = 3000 }: { kind: SubmissionKind; schema: S; minFillMs?: number },
) {
  const ip = clientIp(request.headers);
  const limit = rateLimit(`${kind}:${ip}`, { limit: 6, windowMs: 10 * 60 * 1000 });
  if (!limit.ok) {
    return json(
      { ok: false, error: "rate_limited", message: "You have sent several requests in a short time. Please wait a few minutes and try again." },
      429,
      { "Retry-After": String(limit.retryAfter) },
    );
  }

  const body = await readJson(request);
  if (!body.ok) return body.response;

  const parsed = inputSchema.safeParse(body.data);
  if (!parsed.success) {
    return json(
      { ok: false, error: "validation", message: "Please check the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error) },
      422,
    );
  }

  const data = parsed.data as Record<string, unknown> & {
    name: string;
    email: string;
    phone?: string;
    organisation?: string;
    company_website?: string;
    fillMs?: number;
  };
  const reference = createReference();

  if (looksLikeSpam(data, minFillTime(minFillMs))) {
    // Answer like a success so automated senders learn nothing.
    return json({ ok: true, reference, message: "Thank you." });
  }

  const payload = stripMeta(data);
  const now = new Date().toISOString();
  const record = {
    name: data.name,
    email: data.email,
    phone: data.phone ?? "",
    organisation: data.organisation ?? "",
  };

  try {
    const db = await getDb();
    await db.insert(schema.submissions).values({
      reference,
      kind,
      status: "new",
      ...record,
      subject: subjectFor(kind, payload),
      message: messageFor(kind, payload),
      payload: JSON.stringify(payload),
      ipHash: hashIp(ip),
      userAgent: (request.headers.get("user-agent") ?? "").slice(0, 300),
      createdAt: now,
      updatedAt: now,
    });
  } catch (error) {
    console.error(`[${kind}] could not store submission ${reference}`, error);
    // Do not lose the lead: fall back to email before reporting failure.
    const delivered = await notify(kind, reference, record, payload).catch(() => false);
    if (delivered) return json({ ok: true, reference });
    return json(
      {
        ok: false,
        error: "server",
        message: `Something went wrong on our side. Please email us at ${site.contact.email} and we will respond quickly.`,
      },
      500,
    );
  }

  after(() => notify(kind, reference, record, payload).catch((error) => console.error("[mail]", error)));

  return json({ ok: true, reference });
}
