import "server-only";
import { findDocs, getDoc, inTransaction, saveDoc, updateDoc } from "@/lib/data/db";
import { T, nowISO } from "@/lib/data/core";
import { todayISO } from "@/lib/format";
import type { AttendanceRecord, Viewer } from "@/lib/types";

function docId(uid: string, date: string) {
  return `${uid}_${date}`;
}

/** First sign-in of the day opens the record; later ones count and refresh it. */
export async function recordSignIn(uid: string, ip: string, deviceLabel: string) {
  const date = todayISO();
  const id = docId(uid, date);
  const now = nowISO();
  await inTransaction(async (conn) => {
    const existing = await getDoc(T.attendance, id, { conn, lock: true });
    if (existing) {
      await saveDoc(T.attendance, { ...existing, lastSeenAt: now, signIns: existing.signIns + 1, deviceLabel, ip }, conn);
    } else {
      await saveDoc(T.attendance, { id, uid, date, firstSignInAt: now, lastSeenAt: now, lastSignOutAt: null, signIns: 1, deviceLabel, ip }, conn);
    }
  });
}

/** Keeps "last seen" current while someone is working, opening the day's record if needed (e.g. after midnight). */
export async function touchAttendance(uid: string, ip: string) {
  const date = todayISO();
  const id = docId(uid, date);
  const now = nowISO();
  await inTransaction(async (conn) => {
    const existing = await getDoc(T.attendance, id, { conn, lock: true });
    if (existing) await saveDoc(T.attendance, { ...existing, lastSeenAt: now, ip }, conn);
    else await saveDoc(T.attendance, { id, uid, date, firstSignInAt: now, lastSeenAt: now, lastSignOutAt: null, signIns: 1, deviceLabel: "", ip }, conn);
  });
}

export async function recordSignOut(uid: string) {
  const now = nowISO();
  await updateDoc(T.attendance, docId(uid, todayISO()), { lastSignOutAt: now, lastSeenAt: now }).catch(() => undefined);
}

/**
 * Attendance between two dates (inclusive). The administrator may read anyone's
 * (or everyone's, without uid); an employee only ever gets their own.
 */
export async function listAttendance(viewer: Viewer, { uid, from, to }: { uid?: string; from: string; to: string }) {
  const owner = viewer.isAdmin ? uid : viewer.uid;
  const records = await findDocs(T.attendance, { ...(owner ? { uid: owner } : {}), date: { gte: from, lte: to } });
  return records.sort(
    (a, b) => b.date.localeCompare(a.date) || (a.firstSignInAt ?? a.lastSeenAt ?? "").localeCompare(b.firstSignInAt ?? b.lastSeenAt ?? ""),
  );
}
