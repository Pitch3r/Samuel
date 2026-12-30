import "server-only";
import { findDocs, saveDoc } from "@/lib/data/db";
import { T, nowISO } from "@/lib/data/core";
import { newId } from "@/lib/ids";
import type { ActivityEntry, Viewer } from "@/lib/types";

type Actor = Pick<Viewer, "uid" | "name"> | { uid: string; name: string };

/** Audit trail. Failures never block the action being logged. */
export async function logActivity(actor: Actor, entry: Pick<ActivityEntry, "action" | "entityType" | "entityId" | "summary">) {
  try {
    await saveDoc(T.activity, { ...entry, id: newId(12), actorId: actor.uid, actorName: actor.name, at: nowISO() });
  } catch (error) {
    console.error("Could not write activity log", error);
  }
}

export async function listActivity(limit = 100): Promise<ActivityEntry[]> {
  return findDocs(T.activity, {}, { orderBy: "at", desc: true, limit });
}

export async function listActivityForEntity(entityId: string, limit = 50): Promise<ActivityEntry[]> {
  return findDocs(T.activity, { entity_id: entityId }, { orderBy: "at", desc: true, limit });
}

export async function listActivityByActor(actorId: string, limit = 50): Promise<ActivityEntry[]> {
  return findDocs(T.activity, { actor_id: actorId }, { orderBy: "at", desc: true, limit });
}
