import { services } from "@/content/services";
import { studyGoals } from "@/content/study-finder";
import { courses } from "@/content/training";
import { ACADEMIC_ENQUIRY, type SubmissionKind } from "@/lib/validation";

export const kindLabels: Record<SubmissionKind, string> = {
  contact: "Enquiry",
  proposal: "Proposal request",
  training: "Training enquiry",
  careers: "Field network application",
};

const fieldLabels: Record<string, string> = {
  enquiryType: "Enquiry type",
  message: "Message",
  goal: "Goal",
  services: "Areas of interest",
  decision: "Decision to inform",
  audience: "Audience",
  geography: "Where",
  timeline: "Timeline",
  budget: "Budget band",
  clientType: "Organisation type",
  role: "Role",
  details: "Additional details",
  course: "Course",
  format: "Preferred format",
  participants: "Participants",
  preferredDates: "Preferred dates",
  provinces: "Provinces available",
  languages: "Languages",
  education: "Highest qualification",
  experience: "Years of experience",
  capiExperience: "CAPI tools experience",
  cvUrl: "CV or profile link",
  statement: "Summary of experience",
  location: "Based in",
};

const HIDDEN = new Set(["name", "email", "phone", "organisation", "consent", "company_website", "startedAt"]);

function formatValue(key: string, value: unknown): string {
  if (Array.isArray(value)) {
    if (key === "services") {
      return value.map((slug) => services.find((service) => service.slug === slug)?.shortTitle ?? String(slug)).join(", ");
    }
    return value.join(", ");
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (key === "course") return courses.find((course) => course.slug === value)?.title ?? String(value);
  return String(value ?? "");
}

/** Label/value pairs for emails and the admin detail view. */
export function describePayload(payload: Record<string, unknown>): { label: string; value: string }[] {
  return Object.entries(payload)
    .filter(([key, value]) => !HIDDEN.has(key) && value !== "" && value !== undefined && value !== null)
    .filter(([, value]) => !(Array.isArray(value) && value.length === 0))
    .map(([key, value]) => ({ label: fieldLabels[key] ?? key, value: formatValue(key, value) }));
}

export function subjectFor(kind: SubmissionKind, payload: Record<string, unknown>) {
  switch (kind) {
    case "contact":
      return String(payload.enquiryType ?? "General enquiry");
    case "proposal":
      return `Proposal: ${String(payload.goal ?? "New study")}`;
    case "training":
      return `Training: ${formatValue("course", payload.course)}`;
    case "careers":
      return `Application: ${String(payload.role ?? "Field network")}`;
  }
}

export function messageFor(kind: SubmissionKind, payload: Record<string, unknown>) {
  switch (kind) {
    case "contact":
      return String(payload.message ?? "");
    case "proposal":
      return String(payload.decision ?? "");
    case "training":
      return String(payload.message ?? "");
    case "careers":
      return String(payload.statement ?? "");
  }
}

const academicGoals = new Set(studyGoals.filter((goal) => goal.partner === "pulseresearch").map((goal) => goal.goal));

export const STUDENT_CLIENT = "Student or individual researcher";

/**
 * Academic enquiries belong to PulseResearch, the group's academic company: a contact
 * enquiry of that type, or a proposal brief from a student, or whose goal or only
 * service area is academic.
 */
export function isAcademicSubmission(kind: SubmissionKind, payload: Record<string, unknown>) {
  if (kind === "contact") return payload.enquiryType === ACADEMIC_ENQUIRY || payload.enquiryType === "Academic support";
  if (kind === "proposal") {
    const areas = Array.isArray(payload.services) ? payload.services : [];
    return (
      payload.clientType === STUDENT_CLIENT ||
      academicGoals.has(String(payload.goal ?? "")) ||
      (areas.length === 1 && areas[0] === "academic-research-support")
    );
  }
  return false;
}

/** The same check for a stored submission, whose payload is saved as JSON text. */
export function isAcademicRecord(record: { kind: SubmissionKind; payload: string }) {
  try {
    return isAcademicSubmission(record.kind, JSON.parse(record.payload) as Record<string, unknown>);
  } catch {
    return false;
  }
}
