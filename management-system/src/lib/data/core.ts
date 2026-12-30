import "server-only";
import type { Table } from "@/lib/data/db";
import type {
  ActivityEntry,
  Announcement,
  Assignment,
  AssignmentFile,
  AssignmentUpdate,
  AttendanceRecord,
  Category,
  Client,
  Device,
  LoginEvent,
  Notification,
  SessionRecord,
  TimeLog,
  UserProfile,
  WorkReport,
} from "@/lib/types";

/** A stored user profile keeps its uid as the document id. */
export type UserDoc = Omit<UserProfile, "uid"> & { id: string };

function table<D extends { id: string }>(name: string, columns?: Table<D>["columns"]): Table<D> {
  return { name, columns };
}

/* Tables and the indexed columns copied from each document (see db.ts). */
export const T = {
  users: table<UserDoc>("users", (doc) => ({ email: doc.deletedAt ? null : doc.email.toLowerCase(), role: doc.role })),
  categories: table<Category>("categories"),
  clients: table<Client>("clients"),
  assignments: table<Assignment>("assignments", (doc) => ({ status: doc.status, client_id: doc.clientId, category_id: doc.categoryId })),
  updates: table<AssignmentUpdate>("assignment_updates", (doc) => ({ assignment_id: doc.assignmentId })),
  files: table<AssignmentFile>("assignment_files", (doc) => ({ assignment_id: doc.assignmentId })),
  timeLogs: table<TimeLog>("time_logs", (doc) => ({ uid: doc.uid, assignment_id: doc.assignmentId, date: doc.date })),
  workReports: table<WorkReport>("work_reports", (doc) => ({ uid: doc.uid })),
  attendance: table<AttendanceRecord>("attendance", (doc) => ({ uid: doc.uid, date: doc.date })),
  devices: table<Device>("devices"),
  sessions: table<SessionRecord>("sessions", (doc) => ({ uid: doc.uid, ended_at: doc.endedAt, expires_at: doc.expiresAt })),
  loginEvents: table<LoginEvent>("login_events", (doc) => ({ at: doc.at })),
  notifications: table<Notification>("notifications", (doc) => ({ uid: doc.uid, is_read: doc.read ? 1 : 0 })),
  activity: table<ActivityEntry>("activity", (doc) => ({ at: doc.at, entity_id: doc.entityId, actor_id: doc.actorId })),
  announcements: table<Announcement>("announcements"),
};

export function nowISO() {
  return new Date().toISOString();
}

export function chunk<T>(values: T[], size = 30) {
  const chunks: T[][] = [];
  for (let i = 0; i < values.length; i += size) chunks.push(values.slice(i, i + size));
  return chunks;
}

export class NotAllowedError extends Error {
  constructor(message = "You do not have permission to do that.") {
    super(message);
    this.name = "NotAllowedError";
  }
}

export class NotFoundError extends Error {
  constructor(message = "That record could not be found.") {
    super(message);
    this.name = "NotFoundError";
  }
}
