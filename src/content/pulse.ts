import type { IconName } from "@/lib/icons";

/** Content for /pulseresearch, the page about the group's academic company. */

export const pulseServices: { title: string; detail: string; icon: IconName }[] = [
  {
    title: "Dissertation and thesis support",
    detail: "Guidance at every stage, from a sharp research question and a sound design to a final draft you understand and can defend.",
    icon: "graduation-cap",
  },
  {
    title: "Research proposals",
    detail: "Structure a strong proposal, with a design, sample and instruments that can answer your question, and the ethics documents committees expect.",
    icon: "file-text",
  },
  {
    title: "Data analysis with SPSS, Stata and NVivo",
    detail: "Choose the right tests, run them correctly and interpret the results in plain language, for quantitative and qualitative data.",
    icon: "sigma",
  },
  {
    title: "Questionnaire design",
    detail: "Questions that measure what you intend, with clear wording, sensible scales and a pilot before data collection begins.",
    icon: "clipboard-check",
  },
  {
    title: "Institutional surveys",
    detail: "Student, staff and graduate surveys for universities and colleges, designed, run and analysed to a professional standard.",
    icon: "school",
  },
  {
    title: "Research training",
    detail: "Practical workshops in research methods and analysis software for students, supervisors and academic staff.",
    icon: "presentation",
  },
];

export const pulseAudiences: { title: string; icon: IconName }[] = [
  { title: "Undergraduate and postgraduate students", icon: "graduation-cap" },
  { title: "Doctoral candidates", icon: "book-open" },
  { title: "Supervisors and academic staff", icon: "users" },
  { title: "Universities and colleges", icon: "landmark" },
];

/** Who does what in the group, shown on /pulseresearch and the About page. */
export const groupCompanies = [
  {
    key: "primeresearch",
    name: "Primeresearch Consultants",
    role: "Parent company",
    summary: "Research and advisory for organisations that need evidence for a decision.",
    serves: ["Businesses and brands", "Government and public agencies", "NGOs and development partners", "Universities as institutions"],
    href: "/services",
    cta: "Explore our services",
  },
  {
    key: "pulseresearch",
    name: "PulseResearch",
    role: "Academic research company",
    summary: "Academic research support for students, academics and universities.",
    serves: ["Students at every level", "Doctoral candidates", "Supervisors and academic staff", "Academic projects and publications"],
    href: "/pulseresearch",
    cta: "About PulseResearch",
  },
] as const;

export const pulseFaqs: { question: string; answer: string }[] = [
  {
    question: "Is PulseResearch part of Primeresearch Consultants?",
    answer:
      "Yes. Primeresearch Consultants is the parent company of PulseResearch. Primeresearch serves organisations; PulseResearch focuses purely on academic research.",
  },
  {
    question: "Which company should I contact?",
    answer:
      "If the research is for a degree, a publication or teaching, contact PulseResearch. If it informs a business, policy or programme decision, contact Primeresearch. Not sure? Contact either and your enquiry will reach the right team within one working day.",
  },
  {
    question: "Can you help with just one stage, such as the analysis?",
    answer: "Yes. Many researchers come for one stage only, such as the proposal, the methodology, the analysis or the final formatting.",
  },
  {
    question: "Do you work with students outside Lusaka?",
    answer: "Yes. Sessions can be held online, so PulseResearch works with students and academics across Zambia and beyond.",
  },
  {
    question: "Will the work still be mine?",
    answer:
      "Yes. Support is given in line with your institution's rules on academic integrity, so the work, and the understanding behind it, remain yours and you can defend it with confidence.",
  },
];
