import { describe, expect, it } from "vitest";
import { site } from "@/config/site";
import { pulseAudiences, pulseServices } from "@/content/pulse";
import { services } from "@/content/services";
import { studyGoals } from "@/content/study-finder";
import { academicInbox } from "@/lib/email";
import { icons } from "@/lib/icons";
import { isAcademicRecord, isAcademicSubmission, STUDENT_CLIENT } from "@/lib/submission-fields";
import { ACADEMIC_ENQUIRY, clientTypes, enquiryTypes } from "@/lib/validation";

const thesisGoal = studyGoals.find((goal) => goal.partner === "pulseresearch");

describe("academic routing to PulseResearch", () => {
  it("recognises academic contact enquiries, including the older label", () => {
    expect(isAcademicSubmission("contact", { enquiryType: ACADEMIC_ENQUIRY })).toBe(true);
    expect(isAcademicSubmission("contact", { enquiryType: "Academic support" })).toBe(true);
    expect(isAcademicSubmission("contact", { enquiryType: "Request a proposal" })).toBe(false);
  });

  it("recognises academic proposal briefs by goal, client type or sole service area", () => {
    expect(isAcademicSubmission("proposal", { goal: thesisGoal?.goal, services: ["market-research"] })).toBe(true);
    expect(isAcademicSubmission("proposal", { goal: "Measure public opinion", clientType: STUDENT_CLIENT })).toBe(true);
    expect(isAcademicSubmission("proposal", { goal: "Something else", services: ["academic-research-support"] })).toBe(true);
    expect(isAcademicSubmission("proposal", { goal: "Something else", services: ["academic-research-support", "market-research"] })).toBe(false);
    expect(isAcademicSubmission("proposal", { goal: "Evaluate a programme", clientType: "NGO or development partner" })).toBe(false);
  });

  it("leaves training enquiries and field applications with Primeresearch", () => {
    expect(isAcademicSubmission("training", { course: "data-analysis-spss" })).toBe(false);
    expect(isAcademicSubmission("careers", { role: "Enumerator / field interviewer" })).toBe(false);
  });

  it("reads stored submissions safely", () => {
    expect(isAcademicRecord({ kind: "contact", payload: JSON.stringify({ enquiryType: ACADEMIC_ENQUIRY }) })).toBe(true);
    expect(isAcademicRecord({ kind: "contact", payload: "not json" })).toBe(false);
  });
});

describe("PulseResearch content", () => {
  it("offers the academic enquiry type and the student client type that route to PulseResearch", () => {
    expect(enquiryTypes).toContain(ACADEMIC_ENQUIRY);
    expect(clientTypes).toContain(STUDENT_CLIENT);
  });

  it("routes the academic service and the thesis goal to PulseResearch", () => {
    const academic = services.filter((service) => service.deliveredBy === "pulseresearch");
    expect(academic.map((service) => service.slug)).toEqual(["academic-research-support"]);
    expect(thesisGoal?.service).toBe("academic-research-support");
  });

  it("has a name and at least one way to reach PulseResearch", () => {
    const pulse = site.group.pulse;
    expect(pulse.name).toBe("PulseResearch");
    expect(Boolean(pulse.email || pulse.phone || pulse.url)).toBe(true);
    if (pulse.url) expect(pulse.url).toMatch(/^https:\/\//);
    if (pulse.whatsapp) expect(pulse.whatsapp).toMatch(/^\d{9,15}$/);
  });

  it("uses only registered icons", () => {
    for (const item of [...pulseServices, ...pulseAudiences]) expect(item.icon in icons, item.icon).toBe(true);
  });
});

describe("academic inbox", () => {
  it("sends academic enquiries to PulseResearch's confirmed inbox by default", () => {
    delete process.env.MAIL_TO_ACADEMIC;
    expect(academicInbox()).toBe("research@pulseprodigy.com");
    expect(academicInbox()).toBe(site.group.pulse.email);
  });

  it("can be pointed at another inbox", () => {
    process.env.MAIL_TO_ACADEMIC = "academic@example.com";
    expect(academicInbox()).toBe("academic@example.com");
    delete process.env.MAIL_TO_ACADEMIC;
  });
});
