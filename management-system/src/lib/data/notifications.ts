import "server-only";
import { countDocs, findDocs, inTransaction, saveDoc } from "@/lib/data/db";
import { T, nowISO } from "@/lib/data/core";
import { newId } from "@/lib/ids";
import { uniq } from "@/lib/utils";
import type { Notification } from "@/lib/types";

export async function notify(uids: string[], message: { title: string; body?: string; href?: string }) {
  const targets = uniq(uids.filter(Boolean));
  if (!targets.length) return;
  const createdAt = nowISO();
  await inTransaction(async (conn) => {
    for (const uid of targets) {
      await saveDoc(
        T.notifications,
        { id: newId(12), uid, title: message.title, body: message.body ?? "", href: message.href ?? "", read: false, createdAt },
        conn,
      );
    }
  });
}

/** Notifies every active administrator. */
export async function notifyAdmins(message: { title: string; body?: string; href?: string }, exceptUid?: string) {
  const admins = await findDocs(T.users, { role: "admin" });
  await notify(
    admins.filter((admin) => admin.status !== "suspended" && !admin.deletedAt && admin.id !== exceptUid).map((admin) => admin.id),
    message,
  );
}

export async function listNotifications(uid: string, limit = 50): Promise<Notification[]> {
  const items = await findDocs(T.notifications, { uid });
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
}

export async function unreadCount(uid: string) {
  return countDocs(T.notifications, { uid, is_read: 0 });
}

export async function markNotificationRead(uid: string, id: string) {
  const items = await findDocs(T.notifications, { id, uid });
  if (items[0] && !items[0].read) await saveDoc(T.notifications, { ...items[0], read: true });
}

export async function markAllNotificationsRead(uid: string) {
  await inTransaction(async (conn) => {
    const unread = await findDocs(T.notifications, { uid, is_read: 0 }, { conn, lock: true });
    for (const item of unread) await saveDoc(T.notifications, { ...item, read: true }, conn);
  });
}
