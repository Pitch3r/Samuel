/**
 * Central site configuration.
 *
 * The owner confirmed the domain and phone number below in December 2026, and
 * chose to show the address as Lusaka, Zambia with no street. They own
 * primeresearchconsultants.co.zm only, not the shorter primeresearch.co.zm.
 * Optional fields left empty are hidden on the site automatically.
 */
export const site = {
  name: "Primeresearch Consultants",
  shortName: "Primeresearch",
  legalName: "Primeresearch Consultants",
  tagline: "Evidence-led insight.",
  aim: "Every decision deserves evidence.",
  promise: "Clear questions. Sound methods. Findings you can act on.",
  primeInsight: "Every dataset has a prime insight. We find it.",
  mission:
    "To gather evidence rigorously and ethically, find the insight that matters most, and present it so clearly that decision makers can act with confidence.",
  vision:
    "A Zambia, and a region, where every important decision, public or private, rests on evidence people can trust.",
  description:
    "Primeresearch Consultants: market research, opinion polling, evaluation and data analysis in Zambia. Evidence-led insight at every level of research.",
  intro:
    "Primeresearch Consultants is a Zambian research and advisory firm specialising in market research, public opinion polling, evaluation and data analysis. We support research at every level, from national studies to individual scholarship through our academic company, PulseResearch, with one discipline throughout: clear questions, sound methods, and findings you can act on.",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.primeresearchconsultants.co.zm").replace(/\/$/, ""),
  locale: "en_ZM",
  /** The firm's private management system for staff (separate app in management-system/). */
  staffPortalUrl: "https://staff.primeresearchconsultants.co.zm",
  newsletterName: "The Prime Insight",

  contact: {
    email: "info@primeresearchconsultants.co.zm",
    phone: "+260 970 304 143",
    phoneHref: "+260970304143",
    /** International format without "+", e.g. "260970000000". Empty hides WhatsApp links. */
    whatsapp: "260970304143",
    address: {
      /** Leave empty to show the city and country only. Update mapUrl to match. */
      street: "" as string,
      city: "Lusaka",
      country: "Zambia",
    },
    hours: "Monday to Friday, 08:00 to 17:00 (CAT)",
    responseTime: "We reply to every enquiry within one working day.",
    mapUrl: "https://www.google.com/maps/search/?api=1&query=Lusaka%2C+Zambia",
  },

  /** Leave empty to hide. Use full URLs. */
  social: {
    linkedin: "",
    facebook: "",
    x: "",
  },

  /**
   * The Primeresearch group. Primeresearch Consultants is the parent company of
   * PulseResearch, which is purely academic: students, academics and university
   * research are routed to it across the site.
   */
  group: {
    line: "Primeresearch Consultants is the parent company of PulseResearch, our academic research company.",
    pulse: {
      name: "PulseResearch",
      role: "Our academic research company",
      summary:
        "PulseResearch is the academic company of the Primeresearch group. It helps students, supervisors and universities plan, analyse and present research.",
      /** Public website as a full URL. Empty hides the website link until the site is live. */
      url: "" as string,
      email: "research@pulseprodigy.com",
      phone: "+260 970 304 143",
      phoneHref: "+260970304143",
      /** International format without "+". Empty hides WhatsApp links. */
      whatsapp: "260970304143",
    },
  },

  legal: {
    line: "Primeresearch Consultants is registered in Zambia. Principal activity: ISIC 7320, Market research and public opinion polling.",
    isic: "ISIC 7320",
    isicLabel: "Market research and public opinion polling",
    section: "Section M: Professional, scientific and technical activities",
    /** Fill in to display in the footer and capability statement. Empty hides. */
    pacraNumber: "",
    tpin: "",
    dataProtectionRegistration: "",
  },
} as const;

/** The address on one line. An empty part, such as the street, is left out. */
export const fullAddress = [site.contact.address.street, site.contact.address.city, site.contact.address.country]
  .filter(Boolean)
  .join(", ");

export type NavItem = { label: string; href: string; description?: string };

export const mainNav: NavItem[] = [
  { label: "Services", href: "/services" },
  { label: "Sectors", href: "/sectors" },
  { label: "Approach", href: "/approach" },
  { label: "Insights", href: "/insights" },
  { label: "Training", href: "/training" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export const footerNav = {
  company: [
    { label: "About us", href: "/about" },
    { label: "Our approach", href: "/approach" },
    { label: "Sectors", href: "/sectors" },
    { label: "Careers and field network", href: "/careers" },
    { label: "PulseResearch (academic)", href: "/pulseresearch" },
    { label: "Contact", href: "/contact" },
  ],
  resources: [
    { label: "Insights", href: "/insights" },
    { label: "Sample size calculator", href: "/tools/sample-size-calculator" },
    { label: "Research training", href: "/training" },
    { label: "Capability statement", href: "/capability-statement" },
    { label: "Request a proposal", href: "/start-a-project" },
  ],
  legal: [
    { label: "Privacy notice", href: "/privacy" },
    { label: "Terms of use", href: "/terms" },
  ],
} satisfies Record<string, NavItem[]>;
