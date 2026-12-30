"use client";

import { useActionState } from "react";
import { KeyRound, LoaderCircle } from "lucide-react";
import { connectMailbox, type ActionState } from "@/app/admin/actions";
import { buttonClasses } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form-controls";
import { SubmitButton } from "@/components/ui/submit-button";

/** Takes the mailbox's password on the dashboard, where the answer is immediate, instead of in the hosting settings. */
export function MailPasswordForm({ problem, mailbox }: { problem: string; mailbox: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(connectMailbox, undefined);

  if (state?.ok) {
    return (
      <p role="status" className="rounded-xl bg-teal-tint px-4 py-3 text-sm text-teal-dark">
        {state.message}
      </p>
    );
  }

  return (
    <form action={action} className="space-y-4 rounded-xl bg-gold-tint px-4 py-4 text-sm text-navy ring-1 ring-gold/40">
      <p>{problem}</p>
      <Field
        label={`App password for ${mailbox}`}
        htmlFor="mail-password"
        hint="Create one in Hostinger, in the mailbox's own menu under Emails, and paste it here. The website tries it with the mail server straight away and saves it only if it works."
        error={state?.error}
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          {/* Shown as typed: a bad paste is easy to see, and browsers do not offer to save it over the dashboard's own password. */}
          <Input
            id="mail-password"
            name="password"
            required
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            invalid={Boolean(state?.error)}
            className="sm:max-w-sm"
          />
          <SubmitButton className={buttonClasses({ variant: "navy" })} disabled={pending}>
            {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <KeyRound className="size-4" aria-hidden="true" />}
            {pending ? "Checking" : "Check and save"}
          </SubmitButton>
        </div>
      </Field>
    </form>
  );
}
