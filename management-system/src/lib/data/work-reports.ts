import "server-only";
import { deleteDoc, findDocs, getDoc, saveDoc, updateDoc } from "@/lib/data/db";
import { NotAllowedError, NotFoundError, T, nowISO } from "@/lib/data/core";
import { logActivity } from "@/lib/data/activity";
import { notify, notifyAdmins } from "@/lib/data/notifications";
import { newId } from "@/lib/ids";
import { clamp } from "@/lib/utils";
import { REPORT_PERIOD_LABELS, type ReportPeriod } from "@/lib/constants";
import type { Viewer, WorkReport } from "@/lib/types";

function normalise(report: WorkReport): WorkReport {
  return {
    ...report,
    accomplishments: report.accomplishments ?? "",
    challenges: report.challenges ?? "",
    nextSteps: report.nextSteps ?? "",
    hours: report.hours ?? null,
    assignmentIds: report.assignmentIds ?? [],
    feedback: report.feedback ?? "",
    rating: report.rating ?? null,
    reviewedAt: report.reviewedAt ?? null,
    reviewedBy: report.reviewedBy ?? null,
  };
}

/** Reports, newest period first. Employees see only their own. */
export async function listWorkReports(viewer: Viewer, { uid }: { uid?: string } = {}): Promise<WorkReport[]> {
  const owner = viewer.isAdmin ? uid : viewer.uid;
  const reports = (await findDocs(T.workReports, owner ? { uid: owner } : {})).map(normalise);
  return reports.sort((a, b) => b.periodStart.localeCompare(a.periodStart) || b.createdAt.localeCompare(a.createdAt));
}

export async function getWorkReport(viewer: Viewer, id: string) {
  if (!id) return null;
  const report = await getDoc(T.workReports, id);
  if (!report) return null;
  if (!viewer.isAdmin && report.uid !== viewer.uid) return null;
  return normalise(report);
}

export type WorkReportInput = {
  period: ReportPeriod;
  periodStart: string;
  periodEnd: string;
  summary: string;
  accomplishments: string;
  challenges: string;
  nextSteps: string;
  hours: number | null;
  assignmentIds: string[];
};

export async function createWorkReport(viewer: Viewer, input: WorkReportInput) {
  const now = nowISO();
  const record: WorkReport = {
    ...input,
    id: newId(12),
    uid: viewer.uid,
    authorName: viewer.name,
    status: "submitted",
    feedback: "",
    rating: null,
    reviewedAt: null,
    reviewedBy: null,
    createdAt: now,
    updatedAt: now,
  };
  await saveDoc(T.workReports, record);
  if (!viewer.isAdmin) {
    await notifyAdmins(
      { title: `${REPORT_PERIOD_LABELS[input.period]} from ${viewer.name}`, body: input.summary.slice(0, 140), href: `/work-reports/${record.id}` },
      viewer.uid,
    );
  }
  await logActivity(viewer, { action: "report.submitted", entityType: "report", entityId: record.id, summary: `Submitted a ${input.period} report for ${input.periodStart}` });
  return record.id;
}

/** The author can edit a report until it has been reviewed. */
export async function updateWorkReport(viewer: Viewer, id: string, input: WorkReportInput) {
  const report = await getWorkReport(viewer, id);
  if (!report) throw new NotFoundError("That report could not be found.");
  if (report.uid !== viewer.uid) throw new NotAllowedError("Only the author can edit a report.");
  if (report.status === "reviewed") throw new NotAllowedError("This report has been reviewed and can no longer be edited.");
  await updateDoc(T.workReports, id, { ...input, updatedAt: nowISO() });
}

export async function reviewWorkReport(viewer: Viewer, id: string, review: { feedback: string; rating: number | null }) {
  if (!viewer.isAdmin) throw new NotAllowedError("Only the administrator can review reports.");
  const report = await getWorkReport(viewer, id);
  if (!report) throw new NotFoundError("That report could not be found.");
  const now = nowISO();
  await updateDoc(T.workReports, id, {
    status: "reviewed",
    feedback: review.feedback,
    rating: review.rating ? clamp(Math.round(review.rating), 1, 5) : null,
    reviewedAt: now,
    reviewedBy: viewer.uid,
    updatedAt: now,
  });
  await notify([report.uid], {
    title: `Feedback on your ${report.period} report`,
    body: review.feedback.slice(0, 140) || "Your report has been reviewed.",
    href: `/work-reports/${id}`,
  });
  await logActivity(viewer, { action: "report.reviewed", entityType: "report", entityId: id, summary: `Reviewed ${report.authorName}'s ${report.period} report` });
}

export async function deleteWorkReport(viewer: Viewer, id: string) {
  const report = await getWorkReport(viewer, id);
  if (!report) throw new NotFoundError("That report could not be found.");
  if (!viewer.isAdmin && (report.uid !== viewer.uid || report.status === "reviewed")) throw new NotAllowedError();
  await deleteDoc(T.workReports, id);
}
