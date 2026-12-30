import "server-only";
import { deleteDoc, findDocs, saveDoc, updateDoc } from "@/lib/data/db";
import { T, nowISO } from "@/lib/data/core";
import { newId } from "@/lib/ids";
import { todayISO } from "@/lib/format";
import type { Announcement } from "@/lib/types";

/** Current announcements, pinned first, newest first. */
export async function listAnnouncements({ includeExpired = false } = {}): Promise<Announcement[]> {
  const today = todayISO();
  const items = await findDocs(T.announcements);
  return items
    .filter((item) => includeExpired || !item.expiresAt || item.expiresAt >= today)
    .sort((a, b) => (a.pinned === b.pinned ? b.createdAt.localeCompare(a.createdAt) : a.pinned ? -1 : 1));
}

export async function createAnnouncement(
  input: Pick<Announcement, "title" | "body" | "pinned" | "expiresAt">,
  author: { uid: string; name: string },
) {
  const id = newId(12);
  await saveDoc(T.announcements, { ...input, id, authorId: author.uid, authorName: author.name, createdAt: nowISO() });
  return id;
}

export async function updateAnnouncement(id: string, patch: Partial<Pick<Announcement, "title" | "body" | "pinned" | "expiresAt">>) {
  await updateDoc(T.announcements, id, patch);
}

export async function deleteAnnouncement(id: string) {
  await deleteDoc(T.announcements, id);
}
