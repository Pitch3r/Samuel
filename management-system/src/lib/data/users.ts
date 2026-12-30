import "server-only";
import { checkPassword, hashPassword } from "@/lib/auth/password";
import { countDocs, findDocs, getDoc, inTransaction, insertDoc, query, saveDoc, updateDoc } from "@/lib/data/db";
import { NotFoundError, T, nowISO, type UserDoc } from "@/lib/data/core";
import { newId } from "@/lib/ids";
import { DEFAULT_TARGETS, type EmploymentType, type Role, type UserStatus } from "@/lib/constants";
import type { UserProfile } from "@/lib/types";
import type { ResultSetHeader } from "mysql2/promise";

function withDefaults(doc: UserDoc): UserProfile {
  return {
    uid: doc.id,
    email: doc.email ?? "",
    role: doc.role === "admin" ? "admin" : "employee",
    status: doc.status === "suspended" ? "suspended" : "active",
    displayName: doc.displayName || doc.email || "Unnamed",
    jobTitle: doc.jobTitle ?? "",
    department: doc.department ?? "",
    staffNumber: doc.staffNumber ?? "",
    phone: doc.phone ?? "",
    location: doc.location ?? "",
    bio: doc.bio ?? "",
    specialisations: doc.specialisations ?? [],
    qualifications: doc.qualifications ?? "",
    employmentType: doc.employmentType ?? "Full time",
    startDate: doc.startDate ?? null,
    photoPath: doc.photoPath ?? null,
    photoUpdatedAt: doc.photoUpdatedAt ?? null,
    emergencyContact: {
      name: doc.emergencyContact?.name ?? "",
      phone: doc.emergencyContact?.phone ?? "",
      relationship: doc.emergencyContact?.relationship ?? "",
    },
    targets: { ...DEFAULT_TARGETS, ...doc.targets },
    createdAt: doc.createdAt ?? nowISO(),
    updatedAt: doc.updatedAt ?? nowISO(),
    lastLoginAt: doc.lastLoginAt ?? null,
    lastSeenAt: doc.lastSeenAt ?? null,
    deletedAt: doc.deletedAt ?? null,
  };
}

function toDoc(profile: UserProfile): UserDoc {
  const { uid, ...rest } = profile;
  return { ...rest, id: uid };
}

export async function getUser(uid: string): Promise<UserProfile | null> {
  const doc = await getDoc(T.users, uid);
  return doc ? withDefaults(doc) : null;
}

export async function requireUserRecord(uid: string) {
  const user = await getUser(uid);
  if (!user) throw new NotFoundError("That member of staff could not be found.");
  return user;
}

/** Everyone, administrator first, then by name. Deleted accounts only when asked for. */
export async function listUsers({ includeDeleted = false } = {}): Promise<UserProfile[]> {
  const users = (await findDocs(T.users)).map(withDefaults).filter((user) => includeDeleted || !user.deletedAt);
  return users.sort((a, b) => (a.role === b.role ? a.displayName.localeCompare(b.displayName) : a.role === "admin" ? -1 : 1));
}

export async function listEmployees({ includeSuspended = true } = {}) {
  const users = await listUsers();
  return users.filter((user) => user.role === "employee" && (includeSuspended || user.status === "active"));
}

/** uid to display name, for labelling records (deleted staff included, so past work keeps their name). */
export async function userNameMap() {
  const users = await listUsers({ includeDeleted: true });
  return new Map(users.map((user) => [user.uid, user.displayName]));
}

/** Active administrator accounts (deleted ones do not count). */
export async function countAdmins() {
  return countDocs(T.users, { role: "admin", email: { gte: "" } });
}

export type NewAccount = {
  email: string;
  password: string;
  role: Role;
  displayName: string;
  jobTitle?: string;
  department?: string;
  staffNumber?: string;
  phone?: string;
  employmentType?: EmploymentType;
  startDate?: string | null;
};

/** Thrown when another account already uses the email address. */
export class EmailInUseError extends Error {
  code = "email-already-exists";
  constructor() {
    super("Another account already uses that email address.");
    this.name = "EmailInUseError";
  }
}

function isDuplicate(error: unknown) {
  return (error as { code?: string })?.code === "ER_DUP_ENTRY";
}

/** Creates a staff login and profile. */
export async function createAccount(input: NewAccount) {
  const now = nowISO();
  const uid = newId(14);
  const profile: UserProfile = {
    uid,
    email: input.email.trim().toLowerCase(),
    role: input.role,
    status: "active",
    displayName: input.displayName,
    jobTitle: input.jobTitle ?? (input.role === "admin" ? "Managing Consultant" : "Research Associate"),
    department: input.department ?? "Research",
    staffNumber: input.staffNumber ?? "",
    phone: input.phone ?? "",
    location: "Lusaka",
    bio: "",
    specialisations: [],
    qualifications: "",
    employmentType: input.employmentType ?? "Full time",
    startDate: input.startDate ?? null,
    photoPath: null,
    photoUpdatedAt: null,
    emergencyContact: { name: "", phone: "", relationship: "" },
    targets: { ...DEFAULT_TARGETS },
    createdAt: now,
    updatedAt: now,
    lastLoginAt: null,
    lastSeenAt: null,
    deletedAt: null,
  };
  const passwordHash = await hashPassword(input.password);
  try {
    // A plain insert: an email already in use fails instead of replacing that account.
    await insertDoc(T.users, toDoc(profile), undefined, { password_hash: passwordHash });
  } catch (error) {
    if (isDuplicate(error)) throw new EmailInUseError();
    throw error;
  }
  return uid;
}

/**
 * Checks an email and password. Returns the uid when they match. A suspended
 * account is reported only to someone who knows its password.
 */
export async function verifyCredentials(email: string, password: string) {
  const normalised = email.trim().toLowerCase();
  const rows = await query("SELECT id, email, password_hash FROM users WHERE email = ? LIMIT 1", [normalised]);
  const found = rows[0] as { id: string; email: string; password_hash: string | null } | undefined;
  // Only an exact match counts (the column compares exactly, and this double-checks it).
  const row = found && found.email === normalised ? found : undefined;
  const ok = await checkPassword(password, row?.password_hash);
  return ok && row ? row.id : null;
}

export type ProfilePatch = Partial<
  Pick<
    UserProfile,
    | "displayName"
    | "jobTitle"
    | "department"
    | "staffNumber"
    | "phone"
    | "location"
    | "bio"
    | "specialisations"
    | "qualifications"
    | "employmentType"
    | "startDate"
    | "emergencyContact"
    | "targets"
    | "photoPath"
    | "photoUpdatedAt"
  >
>;

export async function updateProfile(uid: string, patch: ProfilePatch) {
  const updated = await updateDoc(T.users, uid, { ...patch, updatedAt: nowISO() });
  if (!updated) throw new NotFoundError("That member of staff could not be found.");
}

export async function changeEmail(uid: string, email: string) {
  try {
    const updated = await updateDoc(T.users, uid, { email: email.trim().toLowerCase(), updatedAt: nowISO() });
    if (!updated) throw new NotFoundError("That member of staff could not be found.");
  } catch (error) {
    if (isDuplicate(error)) throw new EmailInUseError();
    throw error;
  }
}

export async function setUserStatus(uid: string, status: UserStatus) {
  const updated = await updateDoc(T.users, uid, { status, updatedAt: nowISO() });
  if (!updated) throw new NotFoundError("That member of staff could not be found.");
}

export async function setPassword(uid: string, password: string) {
  const hash = await hashPassword(password);
  const result = await query<ResultSetHeader>("UPDATE users SET password_hash = ? WHERE id = ? AND email IS NOT NULL", [hash, uid]);
  if (!result.affectedRows) throw new NotFoundError("That member of staff could not be found.");
}

export async function recordLogin(uid: string) {
  const now = nowISO();
  await updateDoc(T.users, uid, { lastLoginAt: now, lastSeenAt: now });
}

export async function touchLastSeen(uid: string) {
  await updateDoc(T.users, uid, { lastSeenAt: nowISO() });
}

/**
 * Closes the login and marks the profile deleted. The name is kept so past
 * work, time and reports still show who did them; contact details and the
 * photo are cleared. The person is taken off open assignments, and those left
 * with nobody assigned are returned.
 */
export async function deleteAccount(uid: string) {
  const now = nowISO();
  let orphaned: { id: string; ref: string; title: string }[] = [];
  await inTransaction(async (conn) => {
    orphaned = [];
    const updated = await updateDoc(
      T.users,
      uid,
      {
        status: "suspended",
        deletedAt: now,
        updatedAt: now,
        phone: "",
        emergencyContact: { name: "", phone: "", relationship: "" },
        photoPath: null,
        photoUpdatedAt: null,
      },
      conn,
    );
    if (!updated) throw new NotFoundError("That member of staff could not be found.");
    await query<ResultSetHeader>("UPDATE users SET password_hash = NULL, email = NULL WHERE id = ?", [uid], conn);

    const rows = await query("SELECT assignment_id FROM assignment_assignees WHERE uid = ?", [uid], conn);
    for (const row of rows) {
      const assignmentId = String(row.assignment_id);
      const assignment = await getDoc(T.assignments, assignmentId, { conn, lock: true });
      if (!assignment || assignment.status === "completed" || assignment.status === "cancelled") continue;
      const remaining = assignment.assigneeIds.filter((id) => id !== uid);
      await saveDoc(T.assignments, { ...assignment, assigneeIds: remaining, updatedAt: now }, conn);
      await query<ResultSetHeader>("DELETE FROM assignment_assignees WHERE assignment_id = ? AND uid = ?", [assignmentId, uid], conn);
      if (!remaining.length) orphaned.push({ id: assignment.id, ref: assignment.ref, title: assignment.title });
    }
  });
  return { orphaned };
}
