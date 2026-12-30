import "server-only";
import { findDocs, getDoc, inTransaction, saveDoc, updateDoc } from "@/lib/data/db";
import { T, nowISO } from "@/lib/data/core";
import { newId } from "@/lib/ids";
import type { Role } from "@/lib/constants";
import type { LoginEvent, SessionRecord } from "@/lib/types";

export async function createSessionRecord(input: { uid: string; role: Role; deviceId: string | null; ip: string; userAgent: string; expiresAt: Date }) {
  const now = nowISO();
  const record: SessionRecord = {
    id: newId(24),
    uid: input.uid,
    role: input.role,
    deviceId: input.deviceId,
    ip: input.ip,
    userAgent: input.userAgent.slice(0, 400),
    createdAt: now,
    lastSeenAt: now,
    expiresAt: input.expiresAt.toISOString(),
    endedAt: null,
    endReason: null,
  };
  await saveDoc(T.sessions, record);
  return record;
}

export async function getSessionRecord(id: string) {
  return getDoc(T.sessions, id);
}

export async function touchSessionRecord(id: string, ip: string) {
  await updateDoc(T.sessions, id, { lastSeenAt: nowISO(), ip });
}

export async function endSessionRecord(id: string, reason: string) {
  await updateDoc(T.sessions, id, (current) => (current.endedAt ? {} : { endedAt: nowISO(), endReason: reason })).catch(() => undefined);
}

export async function listOpenSessions(): Promise<SessionRecord[]> {
  const now = nowISO();
  const open = await findDocs(T.sessions, { ended_at: null, expires_at: { gte: now } });
  return open.sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt));
}

export async function listSessionsForUser(uid: string, limit = 30): Promise<SessionRecord[]> {
  const sessions = await findDocs(T.sessions, { uid });
  return sessions.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
}

/** Signs a person out everywhere. */
export async function endAllSessionsFor(uid: string, reason: string) {
  return inTransaction(async (conn) => {
    const open = await findDocs(T.sessions, { uid, ended_at: null }, { conn, lock: true });
    const endedAt = nowISO();
    for (const session of open) await saveDoc(T.sessions, { ...session, endedAt, endReason: reason }, conn);
    return open.length;
  });
}

export async function recordLoginEvent(event: Omit<LoginEvent, "id" | "at">) {
  try {
    await saveDoc(T.loginEvents, { ...event, id: newId(12), userAgent: event.userAgent.slice(0, 400), at: nowISO() });
  } catch (error) {
    console.error("Could not record sign-in event", error);
  }
}

export async function listLoginEvents(limit = 100): Promise<LoginEvent[]> {
  return findDocs(T.loginEvents, {}, { orderBy: "at", desc: true, limit });
}
