import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Globe, Mail, MessageCircle, Phone, ShieldCheck } from "lucide-react";
import { PrimeArc } from "@/components/brand/prime-arc";
import { PulseLogo } from "@/components/brand/pulse-logo";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { GroupCompanies } from "@/components/sections/group-companies";
import { PageHero } from "@/components/sections/page-hero";
import { FaqJsonLd, JsonLd } from "@/components/seo/json-ld";
import { Accordion } from "@/components/ui/accordion";
import { ButtonLink } from "@/components/ui/button";
import { Container, Section } from "@/components/ui/container";
import { EmailText } from "@/components/ui/email-text";
import { Icon } from "@/components/ui/icon";
import { SectionHeading } from "@/components/ui/section-heading";
import { site } from "@/config/site";
import { pulseAudiences, pulseFaqs, pulseServices } from "@/content/pulse";
import { absoluteUrl } from "@/lib/utils";

const pulse = site.group.pulse;

export const metadata: Metadata = {
  title: "PulseResearch, our academic research company",
  description:
    "PulseResearch, the academic company of the Primeresearch group: dissertation support, proposals, SPSS, Stata and NVivo analysis and research training in Zambia.",
  alternates: { canonical: "/pulseresearch" },
};

/** Ways to reach PulseResearch; empty details are left out. */
function pulseContacts() {
  return [
    pulse.email && { icon: Mail, label: "Email", value: <EmailText email={pulse.email} />, href: `mailto:${pulse.email}` },
    pulse.whatsapp && {
      icon: MessageCircle,
      label: "WhatsApp",
      value: pulse.phone,
      href: `https://wa.me/${pulse.whatsapp}?text=${encodeURIComponent("Hello PulseResearch, I would like support with my research.")}`,
    },
    pulse.phone && { icon: Phone, label: "Phone", value: pulse.phone, href: `tel:${pulse.phoneHref}` },
    pulse.url && { icon: Globe, label: "Website", value: pulse.url.replace(/^https?:\/\//, ""), href: pulse.url },
  ].filter((item) => Boolean(item)) as { icon: typeof Mail; label: string; value: React.ReactNode; href: string }[];
}

export default function PulseResearchPage() {
  const contacts = pulseContacts();
  // The hero card skips the phone line when WhatsApp shows the same number; the contact section lists both.
  const heroContacts = contacts.filter((item) => item.label !== "Phone" || !pulse.whatsapp);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Organization",
          "@id": `${site.url}/pulseresearch#organization`,
          name: pulse.name,
          description: pulse.summary,
          url: pulse.url || absoluteUrl("/pulseresearch"),
          ...(pulse.email ? { email: pulse.email } : {}),
          ...(pulse.phone ? { telephone: pulse.phone } : {}),
          areaServed: { "@type": "Country", name: "Zambia" },
          parentOrganization: { "@id": `${site.url}/#organization` },
        }}
      />
      <PageHero
        eyebrow={pulse.role}
        title="Academic research support, from PulseResearch."
        lead={`${pulse.summary} Academic work gets the same care for method and ethics as every study the group runs.`}
        crumbs={[{ name: "PulseResearch", href: "/pulseresearch" }]}
        aside={
          <div className="rounded-[1.5rem] bg-white p-7 text-charcoal shadow-lift">
            <PulseLogo size="lg" />
            <p className="mt-4 text-sm text-slate">Part of the Primeresearch group</p>
            {heroContacts.length > 0 && (
              <ul className="mt-6 space-y-3 border-t border-mist pt-5 text-sm">
                {heroContacts.map((item) => (
                  <li key={item.label}>
                    <a
                      href={item.href}
                      {...(item.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                      className="group flex items-center gap-3 font-medium text-pulse-ink hover:text-pulse"
                    >
                      <item.icon className="size-4 shrink-0 text-pulse" aria-hidden="true" />
                      <span className="sr-only">{item.label}: </span>
                      <span className="[overflow-wrap:anywhere]">{item.value}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        }
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="#contact" variant="gold" size="lg" arrow>
            Contact PulseResearch
          </ButtonLink>
          <ButtonLink href="/contact?enquiry=academic" variant="outline-light" size="lg">
            Send an enquiry
          </ButtonLink>
        </div>
      </PageHero>

      <Section labelledBy="pulse-services-heading">
        <Container>
          <SectionHeading
            id="pulse-services-heading"
            eyebrow="What PulseResearch does"
            title="Support at every stage of academic research."
            lead="From the first proposal to the final defence, PulseResearch helps you plan sound research, analyse it properly and present it clearly."
          />
          <Stagger className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {pulseServices.map((service) => (
              <StaggerItem key={service.title} className="rounded-card border border-mist bg-white p-7 transition-shadow duration-500 hover:shadow-card">
                <span className="grid size-12 place-items-center rounded-2xl bg-pulse-tint text-pulse">
                  <Icon name={service.icon} className="size-[1.35rem]" aria-hidden="true" />
                </span>
                <h3 className="mt-6 font-display text-lg leading-snug font-bold text-navy">{service.title}</h3>
                <p className="mt-2.5 text-[0.95rem] leading-relaxed text-slate">{service.detail}</p>
              </StaggerItem>
            ))}
          </Stagger>
        </Container>
      </Section>

      <Section tone="cloud" labelledBy="pulse-audience-heading">
        <Container>
          <div className="grid gap-12 lg:grid-cols-[1fr_1fr] lg:gap-20">
            <div>
              <SectionHeading id="pulse-audience-heading" eyebrow="Who it serves" title="For students, academics and universities." />
              <Stagger as="ul" className="mt-10 grid gap-3 sm:grid-cols-2">
                {pulseAudiences.map((audience) => (
                  <StaggerItem as="li" key={audience.title} className="flex items-center gap-4 rounded-card border border-mist bg-white p-5">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-pulse-tint text-pulse">
                      <Icon name={audience.icon} className="size-[1.1rem]" aria-hidden="true" />
                    </span>
                    <span className="text-[0.95rem] leading-snug font-semibold text-navy">{audience.title}</span>
                  </StaggerItem>
                ))}
              </Stagger>
            </div>
            <Reveal className="self-end">
              <div className="on-dark rounded-card bg-navy p-8 text-white sm:p-10">
                <span className="grid size-12 place-items-center rounded-2xl bg-white/10">
                  <ShieldCheck className="size-6 text-pulse-light" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <h3 className="mt-6 font-display text-xl font-bold text-white">Work that stays yours</h3>
                <p className="mt-3 leading-relaxed text-white/75">
                  Support is given in line with your institution&apos;s rules on academic integrity. PulseResearch teaches, advises and
                  reviews, so the work, and the understanding behind it, remain yours and you can defend them with confidence.
                </p>
              </div>
            </Reveal>
          </div>
        </Container>
      </Section>

      <Section labelledBy="group-heading">
        <Container>
          <SectionHeading
            id="group-heading"
            eyebrow="The Primeresearch group"
            title="One group, two focused companies."
            lead="Organisations commission research from Primeresearch Consultants. Academic work goes to PulseResearch. Both share the group's standards on method, ethics and data protection."
          />
          <div className="mt-12">
            <GroupCompanies current="pulseresearch" />
          </div>
        </Container>
      </Section>

      <Section tone="cloud" labelledBy="pulse-faq-heading">
        <FaqJsonLd items={pulseFaqs} />
        <Container>
          <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
            <SectionHeading id="pulse-faq-heading" eyebrow="Questions" title="About PulseResearch." />
            <Reveal>
              <Accordion items={pulseFaqs} />
            </Reveal>
          </div>
        </Container>
      </Section>

      <section id="contact" aria-labelledby="pulse-contact-heading" className="relative scroll-mt-24 bg-white py-20 sm:py-24">
        <Container>
          <Reveal>
            <div className="on-dark relative isolate overflow-hidden rounded-[2rem] bg-navy px-5 py-12 text-white min-[380px]:px-7 sm:px-14 sm:py-16 lg:px-20 lg:py-20">
              <div aria-hidden="true" className="bg-grid-dark absolute inset-0 -z-10 opacity-50" />
              <PrimeArc tone="dark" segmentSweep={0} className="-right-[16rem] -bottom-[22rem] -z-10 size-[40rem] lg:-right-[10rem]" />
              <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-center">
                <div>
                  <PulseLogo tone="dark" size="lg" />
                  <h2 id="pulse-contact-heading" className="mt-8 font-display text-h2 font-bold text-white">
                    Working on a thesis, proposal or paper?
                  </h2>
                  <p className="mt-5 max-w-xl text-lead text-white/75">
                    Tell PulseResearch where you are and what you need. You will get a reply with the next steps and what the support involves.
                  </p>
                </div>
                <div className="space-y-3">
                  {contacts.map((item) => (
                    <a
                      key={item.label}
                      href={item.href}
                      {...(item.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                      className="group flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.05] p-4 transition-colors hover:border-white/25 hover:bg-white/[0.09]"
                    >
                      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10">
                        <item.icon className="size-5 text-pulse-light" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs text-white/55">{item.label}</span>
                        <span className="block font-semibold [overflow-wrap:anywhere] text-white">{item.value}</span>
                      </span>
                      <ArrowUpRight className="size-4 text-white/50 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                    </a>
                  ))}
                  <Link
                    href="/contact?enquiry=academic"
                    className="flex items-center justify-between gap-4 rounded-2xl bg-gold px-5 py-4 font-display font-semibold text-navy transition-colors hover:bg-gold-dark"
                  >
                    Prefer a form? Send an academic enquiry
                    <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </Reveal>
        </Container>
      </section>
    </>
  );
}
