import "server-only";
import { deleteDoc, findDocs, getDoc, inTransaction, saveDoc } from "@/lib/data/db";
import { NotAllowedError, NotFoundError, T, nowISO } from "@/lib/data/core";
import { getAssignmentFor } from "@/lib/data/assignments";
import { logActivity } from "@/lib/data/activity";
import { newId } from "@/lib/ids";
import { round } from "@/lib/utils";
import { isOpenStatus } from "@/lib/constants";
import type { TimeLog, Viewer } from "@/lib/types";

/** Time logged between two dates. Employees only ever see their own. */
export async function listTimeLogs(viewer: Viewer, { uid, from, to }: { uid?: string; from: string; to: string }) {
  const owner = viewer.isAdmin ? uid : viewer.uid;
  const logs = await findDocs(T.timeLogs, { ...(owner ? { uid: owner } : {}), date: { gte: from, lte: to } });
  return logs.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

/** Time on one assignment: everyone's for the administrator, only their own for an employee. */
export async function listTimeLogsForAssignment(viewer: Viewer, assignmentId: string) {
  const assignment = await getAssignmentFor(viewer, assignmentId);
  if (!assignment) return [];
  const logs = await findDocs(T.timeLogs, { assignment_id: assignmentId });
  return logs.filter((log) => viewer.isAdmin || log.uid === viewer.uid).sort((a, b) => b.date.localeCompare(a.date));
}

export async function createTimeLog(
  viewer: Viewer,
  input: { assignmentId: string | null; date: string; hours: number; note: string; uid?: string },
) {
  const uid = viewer.isAdmin && input.uid ? input.uid : viewer.uid;
  let assignmentTitle = "General office work";
  let assignmentRef = "";
  if (input.assignmentId) {
    const assignment = await getAssignmentFor(viewer, input.assignmentId);
    if (!assignment) throw new NotFoundError("That assignment could not be found.");
    if (!assignment.assigneeIds.includes(uid) && !viewer.isAdmin) throw new NotAllowedError("You can only log time to your own assignments.");
    if (!viewer.isAdmin && !isOpenStatus(assignment.status)) {
      throw new NotAllowedError("This assignment is closed. Log the time as general office work, or ask the administrator to reopen it.");
    }
    assignmentTitle = assignment.title;
    assignmentRef = assignment.ref;
  }
  const record: TimeLog = {
    id: newId(12),
    uid,
    assignmentId: input.assignmentId,
    assignmentTitle,
    assignmentRef,
    date: input.date,
    hours: input.hours,
    note: input.note,
    createdAt: nowISO(),
  };
  // The entry and the assignment's running total are written together, locking the assignment first.
  await inTransaction(async (conn) => {
    const assignment = input.assignmentId ? await getDoc(T.assignments, input.assignmentId, { conn, lock: true }) : null;
    await saveDoc(T.timeLogs, record, conn);
    if (assignment) await saveDoc(T.assignments, { ...assignment, loggedHours: round((assignment.loggedHours ?? 0) + input.hours, 2) }, conn);
  });
  await logActivity(viewer, {
    action: "time.logged",
    entityType: "time",
    entityId: record.id,
    summary: `Logged ${input.hours} h on ${input.date}${assignmentRef ? ` to ${assignmentRef}` : ""}`,
  });
  return record.id;
}

export async function deleteTimeLog(viewer: Viewer, id: string) {
  // One transaction, so deleting the same entry twice at once only subtracts its hours once.
  const log = await inTransaction(async (conn) => {
    // Read the entry, lock its assignment, then lock and re-check the entry (assignment first, as elsewhere).
    const peek = await getDoc(T.timeLogs, id, { conn });
    if (!peek) throw new NotFoundError("That time entry could not be found.");
    const assignment = peek.assignmentId ? await getDoc(T.assignments, peek.assignmentId, { conn, lock: true }) : null;
    const found = await getDoc(T.timeLogs, id, { conn, lock: true });
    if (!found) throw new NotFoundError("That time entry could not be found.");
    if (!viewer.isAdmin && found.uid !== viewer.uid) throw new NotAllowedError();
    await deleteDoc(T.timeLogs, id, conn);
    if (assignment && assignment.id === found.assignmentId) {
      await saveDoc(T.assignments, { ...assignment, loggedHours: Math.max(round((assignment.loggedHours ?? 0) - found.hours, 2), 0) }, conn);
    }
    return found;
  });
  await logActivity(viewer, {
    action: "time.deleted",
    entityType: "time",
    entityId: id,
    summary: `Deleted ${log.hours} h on ${log.date}${log.assignmentRef ? ` from ${log.assignmentRef}` : ""}`,
  });
}
