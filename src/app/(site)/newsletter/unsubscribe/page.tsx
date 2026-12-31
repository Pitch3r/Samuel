import type { Metadata } from "next";
import { PageHero } from "@/components/sections/page-hero";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmailText } from "@/components/ui/email-text";
import { site } from "@/config/site";

export const metadata: Metadata = {
  title: "Unsubscribe",
  robots: { index: false },
};

type Props = { searchParams: Promise<{ token?: string | string[] }> };

/** Asks before unsubscribing, so link scanners in mail systems cannot unsubscribe anyone. */
export default async function UnsubscribePage({ searchParams }: Props) {
  const { token } = await searchParams;
  const value = typeof token === "string" ? token : "";

  if (!value) {
    return (
      <PageHero
        eyebrow={site.newsletterName}
        title="We could not find that subscription."
        lead={
          <>
            The link may be incomplete. If you keep receiving emails, write to us at <EmailText email={site.contact.email} /> and we will remove you.
          </>
        }
      >
        <ButtonLink href="/" variant="gold" size="lg" arrow>
          Back to the home page
        </ButtonLink>
      </PageHero>
    );
  }

  return (
    <PageHero
      eyebrow={site.newsletterName}
      title="Unsubscribe from our newsletter?"
      lead="You will stop receiving the monthly note on methods, data and what the evidence says. You can subscribe again at any time."
    >
      <form method="post" action={`/api/newsletter/unsubscribe?token=${encodeURIComponent(value)}`} className="flex flex-col gap-3 sm:flex-row">
        <Button type="submit" variant="gold" size="lg">
          Unsubscribe
        </Button>
        <ButtonLink href="/" variant="outline-light" size="lg">
          Keep my subscription
        </ButtonLink>
      </form>
    </PageHero>
  );
}
