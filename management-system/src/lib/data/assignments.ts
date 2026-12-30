import "server-only";
import type { PoolConnection, ResultSetHeader } from "mysql2/promise";
import { deleteDoc, deleteDocs, docsFrom, findDocs, getDoc, inTransaction, query, saveDoc } from "@/lib/data/db";
import { NotAllowedError, NotFoundError, T, nowISO } from "@/lib/data/core";
import { logActivity } from "@/lib/data/activity";
import { notify, notifyAdmins } from "@/lib/data/notifications";
import { openFile, removeFile, removeFolder, saveFile } from "@/lib/storage";
import { newId } from "@/lib/ids";
import { clamp } from "@/lib/utils";
import { todayISO } from "@/lib/format";
import {
  EMPLOYEE_TRANSITIONS,
  STATUS_LABELS,
  type AcademicLevel,
  type AssignmentStatus,
  type FileKind,
  type PaymentStatus,
  type Priority,
  type Track,
} from "@/lib/constants";
import type { Assignment, AssignmentFile, AssignmentUpdate, Milestone, Viewer } from "@/lib/types";

/*
 * Assignments are the heart of the system. Every function here takes the
 * viewer and enforces who may see or change what:
 *  - the administrator can do everything;
 *  - an employee can see and work on assignments they are assigned to, move
 *    them through the employee status steps, report progress, tick milestones,
 *    comment and upload files. Creating, editing, approving, rating, payment
 *    details and deleting are for the administrator only. Completed and
 *    cancelled work is read-only for employees until it is reopened.
 */

const MAX_MILESTONES = 30;

function normalise(doc: Assignment): Assignment {
  return {
    ...doc,
    description: doc.description ?? "",
    academicLevel: doc.academicLevel ?? null,
    clientId: doc.clientId ?? null,
    clientName: doc.clientName ?? "",
    assigneeIds: doc.assigneeIds ?? [],
    progress: doc.progress ?? 0,
    startDate: doc.startDate ?? null,
    dueDate: doc.dueDate ?? null,
    submittedAt: doc.submittedAt ?? null,
    completedAt: doc.completedAt ?? null,
    estimatedHours: doc.estimatedHours ?? null,
    loggedHours: doc.loggedHours ?? 0,
    fee: doc.fee ?? null,
    paymentStatus: doc.paymentStatus ?? "not_invoiced",
    amountPaid: doc.amountPaid ?? 0,
    milestones: doc.milestones ?? [],
    tags: doc.tags ?? [],
    qualityRating: doc.qualityRating ?? null,
    reviewNote: doc.reviewNote ?? "",
  };
}

export function canView(viewer: Viewer, assignment: Assignment) {
  return viewer.isAdmin || assignment.assigneeIds.includes(viewer.uid);
}

function assertAdmin(viewer: Viewer) {
  if (!viewer.isAdmin) throw new NotAllowedError("Only the administrator can do that.");
}

/** Completed and cancelled work is read-only for employees until the administrator reopens it. */
export function assertOpenFor(viewer: Viewer, assignment: Pick<Assignment, "status">) {
  if (!viewer.isAdmin && (assignment.status === "completed" || assignment.status === "cancelled")) {
    throw new NotAllowedError("This assignment is closed. Ask the administrator to reopen it.");
  }
}

/** Writes an assignment and keeps its assignee lookup rows in step. */
async function store(conn: PoolConnection, assignment: Assignment) {
  await saveDoc(T.assignments, assignment, conn);
  await query<ResultSetHeader>("DELETE FROM assignment_assignees WHERE assignment_id = ?", [assignment.id], conn);
  for (const uid of new Set(assignment.assigneeIds)) {
    await query<ResultSetHeader>("INSERT IGNORE INTO assignment_assignees (assignment_id, uid) VALUES (?, ?)", [assignment.id, uid], conn);
  }
}

/* ------------------------------------------------------------------ reads */

const byNewest = (a: Assignment, b: Assignment) => b.createdAt.localeCompare(a.createdAt);

async function assignedTo(uid: string) {
  const rows = await query(
    "SELECT a.id, a.doc FROM assignments a JOIN assignment_assignees x ON x.assignment_id = a.id WHERE x.uid = ?",
    [uid],
  );
  return docsFrom<Assignment>(rows).map(normalise).sort(byNewest);
}

/** Every assignment the viewer may see. */
export async function listAssignmentsFor(viewer: Viewer): Promise<Assignment[]> {
  if (!viewer.isAdmin) return assignedTo(viewer.uid);
  return (await findDocs(T.assignments)).map(normalise).sort(byNewest);
}

/** Admin-only full list, used by reports and the team dashboard. */
export async function listAllAssignments(viewer: Viewer): Promise<Assignment[]> {
  assertAdmin(viewer);
  return listAssignmentsFor(viewer);
}

/** Assignments for one employee (administrator, or the employee themself). */
export async function listAssignmentsForUser(viewer: Viewer, uid: string): Promise<Assignment[]> {
  if (!viewer.isAdmin && viewer.uid !== uid) throw new NotAllowedError();
  return assignedTo(uid);
}

export async function listAssignmentsForClient(viewer: Viewer, clientId: string): Promise<Assignment[]> {
  assertAdmin(viewer);
  return (await findDocs(T.assignments, { client_id: clientId })).map(normalise).sort(byNewest);
}

/** The assignment, or null when it does not exist or the viewer may not see it. */
export async function getAssignmentFor(viewer: Viewer, id: string): Promise<Assignment | null> {
  if (!id || id.length > 64) return null;
  const doc = await getDoc(T.assignments, id);
  if (!doc) return null;
  const assignment = normalise(doc);
  return canView(viewer, assignment) ? assignment : null;
}

async function requireAssignment(viewer: Viewer, id: string) {
  const assignment = await getAssignmentFor(viewer, id);
  if (!assignment) throw new NotFoundError("That assignment could not be found.");
  return assignment;
}

export async function listUpdates(viewer: Viewer, assignmentId: string): Promise<AssignmentUpdate[]> {
  await requireAssignment(viewer, assignmentId);
  const updates = await findDocs(T.updates, { assignment_id: assignmentId });
  return updates.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listFiles(viewer: Viewer, assignmentId: string): Promise<AssignmentFile[]> {
  await requireAssignment(viewer, assignmentId);
  const files = await findDocs(T.files, { assignment_id: assignmentId });
  return files.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
}

export async function getFileFor(viewer: Viewer, assignmentId: string, fileId: string) {
  if (!fileId || fileId.length > 64) return null;
  const assignment = await getAssignmentFor(viewer, assignmentId);
  if (!assignment) return null;
  const file = await getDoc(T.files, fileId);
  return file && file.assignmentId === assignmentId ? file : null;
}

/** Opens a stored file for streaming to the browser (after getFileFor's checks). */
export function openAssignmentFile(file: AssignmentFile) {
  return openFile(file.storagePath);
}

/* ------------------------------------------------------------------ helpers */

async function addUpdate(
  assignmentId: string,
  author: { uid: string; name: string },
  update: Pick<AssignmentUpdate, "kind" | "text"> & Partial<Pick<AssignmentUpdate, "progress" | "fromStatus" | "toStatus">>,
  conn?: PoolConnection,
) {
  const record: AssignmentUpdate = {
    id: newId(12),
    assignmentId,
    authorId: author.uid,
    authorName: author.name,
    kind: update.kind,
    text: update.text,
    progress: update.progress ?? null,
    fromStatus: update.fromStatus ?? null,
    toStatus: update.toStatus ?? null,
    createdAt: nowISO(),
  };
  await saveDoc(T.updates, record, conn);
}

/** Next human reference, PR-YYYY-NNNN, numbered per year in Lusaka time. */
async function nextReference(conn: PoolConnection) {
  const year = Number(todayISO().slice(0, 4));
  const rows = await query("SELECT doc FROM counters WHERE id = 'assignments' FOR UPDATE", [], conn);
  const data = rows[0] ? (JSON.parse(String(rows[0].doc)) as { year?: number; seq?: number }) : undefined;
  const seq = data?.year === year ? (data.seq ?? 0) + 1 : 1;
  await query<ResultSetHeader>(
    "INSERT INTO counters (id, doc) VALUES ('assignments', ?) ON DUPLICATE KEY UPDATE doc = VALUES(doc)",
    [JSON.stringify({ year, seq })],
    conn,
  );
  return `PR-${year}-${String(seq).padStart(4, "0")}`;
}

function others(assignment: Assignment, viewer: Viewer) {
  return assignment.assigneeIds.filter((uid) => uid !== viewer.uid);
}

/**
 * Keeps fee, amount paid and payment status consistent: "paid" means the full
 * fee was received, and receiving the full fee means "paid".
 */
export function normalisePayment(payment: { fee: number | null; paymentStatus: PaymentStatus; amountPaid: number }) {
  const fee = payment.fee !== null && payment.fee > 0 ? payment.fee : null;
  let { paymentStatus, amountPaid } = payment;
  amountPaid = Math.max(amountPaid || 0, 0);
  if (fee !== null && amountPaid > fee) throw new NotAllowedError("The amount paid cannot be more than the fee.");
  if (paymentStatus === "paid" && fee !== null) amountPaid = fee;
  else if (fee !== null && amountPaid >= fee && paymentStatus !== "waived") paymentStatus = "paid";
  else if (amountPaid > 0 && (paymentStatus === "not_invoiced" || paymentStatus === "invoiced")) paymentStatus = "part_paid";
  return { fee: payment.fee, paymentStatus, amountPaid };
}

/* ------------------------------------------------------------------ admin: create, edit, delete */

export type AssignmentInput = {
  title: string;
  description: string;
  track: Track;
  categoryId: string;
  categoryName: string;
  academicLevel: AcademicLevel | null;
  clientId: string | null;
  clientName: string;
  assigneeIds: string[];
  priority: Priority;
  startDate: string | null;
  dueDate: string | null;
  estimatedHours: number | null;
  fee: number | null;
  paymentStatus: PaymentStatus;
  amountPaid: number;
  tags: string[];
  milestones?: { title: string; dueDate: string | null }[];
};

export async function createAssignment(viewer: Viewer, input: AssignmentInput) {
  assertAdmin(viewer);
  const now = nowISO();
  const { milestones = [], ...fields } = input;
  const payment = normalisePayment(fields);
  const created = await inTransaction(async (conn) => {
    const ref = await nextReference(conn);
    const assignment: Assignment = {
      ...fields,
      ...payment,
      id: newId(14),
      ref,
      status: "not_started",
      progress: 0,
      submittedAt: null,
      completedAt: null,
      loggedHours: 0,
      milestones: milestones.slice(0, MAX_MILESTONES).map((milestone) => ({
        id: newId(8),
        title: milestone.title,
        dueDate: milestone.dueDate,
        done: false,
        doneAt: null,
        doneBy: null,
      })),
      qualityRating: null,
      reviewNote: "",
      createdBy: viewer.uid,
      createdAt: now,
      updatedAt: now,
    };
    await store(conn, assignment);
    await addUpdate(assignment.id, viewer, { kind: "system", text: `Created ${ref} and assigned it.` }, conn);
    return assignment;
  });
  await notify(input.assigneeIds.filter((uid) => uid !== viewer.uid), {
    title: `New assignment: ${input.title}`,
    body: `${created.ref}${input.dueDate ? `, due ${input.dueDate}` : ""}`,
    href: `/assignments/${created.id}`,
  });
  await logActivity(viewer, { action: "assignment.created", entityType: "assignment", entityId: created.id, summary: `Created ${created.ref} "${input.title}"` });
  return { id: created.id, ref: created.ref };
}

export async function updateAssignment(viewer: Viewer, id: string, input: Omit<AssignmentInput, "milestones">) {
  assertAdmin(viewer);
  const payment = normalisePayment(input);
  const before = await inTransaction(async (conn) => {
    const current = await getDoc(T.assignments, id, { conn, lock: true });
    if (!current) throw new NotFoundError("That assignment could not be found.");
    const existing = normalise(current);
    await store(conn, { ...existing, ...input, ...payment, id, updatedAt: nowISO() });
    return existing;
  });

  const added = input.assigneeIds.filter((uid) => !before.assigneeIds.includes(uid) && uid !== viewer.uid);
  if (added.length) await notify(added, { title: `New assignment: ${input.title}`, body: before.ref, href: `/assignments/${id}` });
  const changes: string[] = [];
  if (before.dueDate !== input.dueDate) changes.push(`due date ${before.dueDate ?? "none"} to ${input.dueDate ?? "none"}`);
  if (before.priority !== input.priority) changes.push(`priority to ${input.priority}`);
  if (added.length) changes.push("assignees");
  await addUpdate(id, viewer, { kind: "system", text: changes.length ? `Updated the assignment (${changes.join(", ")}).` : "Updated the assignment details." });
  if (before.dueDate !== input.dueDate) {
    await notify(others({ ...before, assigneeIds: input.assigneeIds }, viewer), {
      title: `Due date changed: ${input.title}`,
      body: `Now due ${input.dueDate ?? "with no fixed date"}.`,
      href: `/assignments/${id}`,
    });
  }
  await logActivity(viewer, { action: "assignment.updated", entityType: "assignment", entityId: id, summary: `Updated ${before.ref} "${input.title}"` });
}

export async function deleteAssignment(viewer: Viewer, id: string) {
  assertAdmin(viewer);
  const assignment = await requireAssignment(viewer, id);
  await inTransaction(async (conn) => {
    // Lock the assignment first, the same order every other writer uses.
    if (!(await getDoc(T.assignments, id, { conn, lock: true }))) throw new NotFoundError("That assignment could not be found.");
    await deleteDocs(T.files, { assignment_id: id }, conn);
    await deleteDocs(T.updates, { assignment_id: id }, conn);
    // Time already logged stays on the timesheet, detached from the assignment.
    const logs = await findDocs(T.timeLogs, { assignment_id: id }, { conn, lock: true });
    for (const log of logs) await saveDoc(T.timeLogs, { ...log, assignmentId: null }, conn);
    await query<ResultSetHeader>("DELETE FROM assignment_assignees WHERE assignment_id = ?", [id], conn);
    await deleteDoc(T.assignments, id, conn);
  });
  // Also removes uploads that finished while the assignment was being deleted.
  await removeFolder(`assignments/${id}`).catch((error) => console.error("Could not remove assignment files", error));
  await logActivity(viewer, { action: "assignment.deleted", entityType: "assignment", entityId: id, summary: `Deleted ${assignment.ref} "${assignment.title}"` });
}

/* ------------------------------------------------------------------ workflow */

export function allowedTransitions(viewer: Viewer, assignment: Assignment): AssignmentStatus[] {
  if (viewer.isAdmin) return (Object.keys(STATUS_LABELS) as AssignmentStatus[]).filter((status) => status !== assignment.status);
  if (!assignment.assigneeIds.includes(viewer.uid)) return [];
  return EMPLOYEE_TRANSITIONS[assignment.status];
}

/** How a status reads in a sentence: "PR-2026-0018 needs revision". */
const STATUS_PHRASES: Record<AssignmentStatus, string> = {
  not_started: "is back to not started",
  in_progress: "is in progress",
  under_review: "is under review",
  revision: "needs revision",
  on_hold: "is on hold",
  completed: "is complete",
  cancelled: "has been cancelled",
};

/** Locks and re-reads an assignment inside a transaction, applying the viewer's visibility. */
async function lockFor(viewer: Viewer, id: string, conn: PoolConnection) {
  const doc = await getDoc(T.assignments, id, { conn, lock: true });
  if (!doc) throw new NotFoundError("That assignment could not be found.");
  const assignment = normalise(doc);
  if (!canView(viewer, assignment)) throw new NotFoundError("That assignment could not be found.");
  return assignment;
}

export async function changeStatus(viewer: Viewer, id: string, to: AssignmentStatus, note = "") {
  // Check and write in one transaction, so two people acting at once cannot
  // both move the assignment from the same starting status.
  const assignment = await inTransaction(async (conn) => {
    const current = await lockFor(viewer, id, conn);
    if (!allowedTransitions(viewer, current).includes(to)) {
      throw new NotAllowedError(`You cannot move this assignment to "${STATUS_LABELS[to]}". Refresh the page to see its latest status.`);
    }
    const now = nowISO();
    const next: Assignment = { ...current, status: to, updatedAt: now };
    if (to === "under_review") next.submittedAt = now;
    if (to === "revision") next.reviewNote = note;
    if (to === "completed") {
      next.completedAt = now;
      next.progress = 100;
    } else if (current.status === "completed") {
      next.completedAt = null;
      next.reviewNote = to === "revision" ? note : "";
    }
    if (to === "in_progress" && current.progress === 0) next.progress = 5;
    await store(conn, next);
    await addUpdate(
      id,
      viewer,
      { kind: "status", text: note || `Moved from ${STATUS_LABELS[current.status]} to ${STATUS_LABELS[to]}.`, fromStatus: current.status, toStatus: to },
      conn,
    );
    return current;
  });

  const href = `/assignments/${id}`;
  if (!viewer.isAdmin) {
    await notifyAdmins(
      {
        title: to === "under_review" ? `Ready for review: ${assignment.title}` : `${viewer.name} moved ${assignment.ref} to ${STATUS_LABELS[to]}`,
        body: note || assignment.title,
        href,
      },
      viewer.uid,
    );
  } else {
    await notify(others(assignment, viewer), { title: `${assignment.ref} ${STATUS_PHRASES[to]}`, body: note || assignment.title, href });
  }
  await logActivity(viewer, {
    action: "assignment.status",
    entityType: "assignment",
    entityId: id,
    summary: `${assignment.ref}: ${STATUS_LABELS[assignment.status]} to ${STATUS_LABELS[to]}`,
  });
}

export async function setProgress(viewer: Viewer, id: string, progress: number, note = "") {
  const value = clamp(Math.round(progress), 0, viewer.isAdmin ? 100 : 99);
  const assignment = await inTransaction(async (conn) => {
    const current = await lockFor(viewer, id, conn);
    assertOpenFor(viewer, current);
    // Reporting progress on work not yet started starts it.
    const movedTo: AssignmentStatus | null = current.status === "not_started" && value > 0 ? "in_progress" : null;
    await store(conn, { ...current, progress: value, status: movedTo ?? current.status, updatedAt: nowISO() });
    await addUpdate(
      id,
      viewer,
      { kind: "progress", text: note || `Progress updated to ${value}%.`, progress: value, ...(movedTo ? { fromStatus: current.status, toStatus: movedTo } : {}) },
      conn,
    );
    return current;
  });
  if (!viewer.isAdmin && note) {
    await notifyAdmins({ title: `${viewer.name} updated ${assignment.ref} (${value}%)`, body: note, href: `/assignments/${id}` }, viewer.uid);
  }
}

export async function addComment(viewer: Viewer, id: string, text: string) {
  const assignment = await inTransaction(async (conn) => {
    const current = await lockFor(viewer, id, conn);
    await store(conn, { ...current, updatedAt: nowISO() });
    await addUpdate(id, viewer, { kind: "comment", text }, conn);
    return current;
  });
  const message = { title: `${viewer.name} commented on ${assignment.ref}`, body: text.slice(0, 140), href: `/assignments/${id}` };
  if (!viewer.isAdmin) await notifyAdmins(message, viewer.uid);
  await notify(others(assignment, viewer), message);
}

/** Reviews submitted work: approve (complete, with a quality rating) or send back for revision. */
export async function reviewAssignment(viewer: Viewer, id: string, review: { decision: "approve" | "revise"; rating: number | null; note: string }) {
  assertAdmin(viewer);
  const assignment = await inTransaction(async (conn) => {
    const current = await lockFor(viewer, id, conn);
    if (current.status !== "under_review") throw new NotAllowedError("This work is no longer waiting for review. Refresh the page.");
    const now = nowISO();
    const next: Assignment =
      review.decision === "approve"
        ? {
            ...current,
            status: "completed",
            progress: 100,
            completedAt: now,
            qualityRating: review.rating ? clamp(Math.round(review.rating), 1, 5) : current.qualityRating,
            reviewNote: review.note,
            updatedAt: now,
          }
        : { ...current, status: "revision", completedAt: null, reviewNote: review.note, updatedAt: now };
    await store(conn, next);
    await addUpdate(
      id,
      viewer,
      {
        kind: "review",
        text:
          review.decision === "approve"
            ? `Approved${review.rating ? ` with a quality rating of ${review.rating}/5` : ""}.${review.note ? ` ${review.note}` : ""}`
            : `Returned for revision. ${review.note}`.trim(),
        fromStatus: current.status,
        toStatus: next.status,
      },
      conn,
    );
    return current;
  });
  await notify(others(assignment, viewer), {
    title: review.decision === "approve" ? `Approved: ${assignment.title}` : `Revision requested: ${assignment.title}`,
    body: review.note || (review.rating ? `Quality rating ${review.rating}/5` : assignment.ref),
    href: `/assignments/${id}`,
  });
  await logActivity(viewer, {
    action: review.decision === "approve" ? "assignment.approved" : "assignment.revision",
    entityType: "assignment",
    entityId: id,
    summary: `${review.decision === "approve" ? "Approved" : "Requested revision on"} ${assignment.ref}`,
  });
}

export async function updatePayment(viewer: Viewer, id: string, payment: { fee: number | null; paymentStatus: PaymentStatus; amountPaid: number }) {
  assertAdmin(viewer);
  const normalised = normalisePayment(payment);
  const assignment = await inTransaction(async (conn) => {
    const current = await lockFor(viewer, id, conn);
    await store(conn, { ...current, ...normalised, updatedAt: nowISO() });
    return current;
  });
  await logActivity(viewer, { action: "assignment.payment", entityType: "assignment", entityId: id, summary: `Updated payment on ${assignment.ref}` });
}

/* ------------------------------------------------------------------ milestones */

async function mutateMilestones(viewer: Viewer, id: string, mutate: (milestones: Milestone[]) => Milestone[], { moveProgress = false } = {}) {
  return inTransaction(async (conn) => {
    const current = await lockFor(viewer, id, conn);
    assertOpenFor(viewer, current);
    const milestones = mutate(current.milestones);
    if (milestones.length > MAX_MILESTONES) throw new NotAllowedError(`An assignment can have up to ${MAX_MILESTONES} milestones.`);
    const next: Assignment = { ...current, milestones, updatedAt: nowISO() };
    if (moveProgress && milestones.length && current.status !== "completed" && current.status !== "cancelled") {
      // Ticking a milestone moves progress to the share done, never to 100% before approval.
      const done = milestones.filter((milestone) => milestone.done).length;
      next.progress = Math.min(Math.round((done / milestones.length) * 100), 99);
      if (current.status === "not_started" && done > 0) next.status = "in_progress";
    }
    await store(conn, next);
  });
}

export async function addMilestone(viewer: Viewer, id: string, title: string, dueDate: string | null) {
  await mutateMilestones(viewer, id, (milestones) => [...milestones, { id: newId(8), title, dueDate, done: false, doneAt: null, doneBy: null }]);
  await addUpdate(id, viewer, { kind: "milestone", text: `Added milestone "${title}".` });
}

export async function toggleMilestone(viewer: Viewer, id: string, milestoneId: string) {
  let toggled: Milestone | undefined;
  await mutateMilestones(
    viewer,
    id,
    (milestones) =>
      milestones.map((milestone) => {
        if (milestone.id !== milestoneId) return milestone;
        const done = !milestone.done;
        toggled = { ...milestone, done, doneAt: done ? nowISO() : null, doneBy: done ? viewer.uid : null };
        return toggled;
      }),
    { moveProgress: true },
  );
  if (toggled) await addUpdate(id, viewer, { kind: "milestone", text: `${toggled.done ? "Completed" : "Reopened"} milestone "${toggled.title}".` });
}

export async function removeMilestone(viewer: Viewer, id: string, milestoneId: string) {
  let removed: Milestone | undefined;
  await mutateMilestones(viewer, id, (milestones) => {
    removed = milestones.find((milestone) => milestone.id === milestoneId);
    return milestones.filter((milestone) => milestone.id !== milestoneId);
  });
  if (removed) await addUpdate(id, viewer, { kind: "milestone", text: `Removed milestone "${removed.title}".` });
}

/* ------------------------------------------------------------------ files */

/** Stores an uploaded file on disk and records it on the assignment. */
export async function addFile(viewer: Viewer, id: string, file: { name: string; contentType: string; data: Buffer; kind: FileKind }) {
  const assignment = await requireAssignment(viewer, id);
  assertOpenFor(viewer, assignment);
  // Use the stored id (ids compare exactly, but never build a path from the URL's spelling).
  id = assignment.id;
  const fileId = newId(12);
  const safeName = file.name.replace(/[^\w.\- ()]+/g, "_").slice(-120) || "file";
  const storagePath = `assignments/${id}/${fileId}-${safeName}`;
  await saveFile(storagePath, file.data);
  const record: AssignmentFile = {
    id: fileId,
    assignmentId: id,
    name: file.name.slice(0, 200),
    size: file.data.byteLength,
    contentType: file.contentType || "application/octet-stream",
    kind: file.kind,
    storagePath,
    uploadedBy: viewer.uid,
    uploadedByName: viewer.name,
    uploadedAt: nowISO(),
  };
  try {
    await inTransaction(async (conn) => {
      // Re-check under a lock: the assignment may have been closed or deleted meanwhile.
      const current = await lockFor(viewer, id, conn);
      assertOpenFor(viewer, current);
      await saveDoc(T.files, record, conn);
      await addUpdate(id, viewer, { kind: "file", text: `Uploaded "${record.name}".` }, conn);
    });
  } catch (error) {
    await removeFile(storagePath).catch(() => undefined);
    throw error;
  }
  const message = { title: `New file on ${assignment.ref}`, body: record.name, href: `/assignments/${id}` };
  if (viewer.isAdmin) await notify(others(assignment, viewer), message);
  else await notifyAdmins(message, viewer.uid);
  return record;
}

export async function deleteFile(viewer: Viewer, id: string, fileId: string) {
  const assignment = await requireAssignment(viewer, id);
  const file = await getFileFor(viewer, id, fileId);
  if (!file) throw new NotFoundError("That file could not be found.");
  if (!viewer.isAdmin) {
    if (file.uploadedBy !== viewer.uid) throw new NotAllowedError("Only the person who uploaded a file can remove it.");
    assertOpenFor(viewer, assignment);
    if (assignment.status === "under_review") throw new NotAllowedError("Files cannot be removed while the work is under review. Withdraw the submission first.");
  }
  await inTransaction(async (conn) => {
    await deleteDoc(T.files, fileId, conn);
    await addUpdate(id, viewer, { kind: "file", text: `Removed "${file.name}".` }, conn);
  });
  await removeFile(file.storagePath);
  await logActivity(viewer, { action: "file.removed", entityType: "assignment", entityId: id, summary: `Removed "${file.name}" from ${assignment.ref}` });
  if (!viewer.isAdmin) {
    await notifyAdmins({ title: `${viewer.name} removed a file from ${assignment.ref}`, body: file.name, href: `/assignments/${id}` }, viewer.uid);
  }
}
