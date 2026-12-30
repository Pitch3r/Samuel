import "server-only";
import { deleteDoc, findDocs, getDoc, inTransaction, saveDoc, updateDoc } from "@/lib/data/db";
import { NotFoundError, T, nowISO } from "@/lib/data/core";
import { newId } from "@/lib/ids";
import type { Client } from "@/lib/types";

export type ClientInput = Omit<Client, "id" | "createdAt" | "updatedAt" | "createdBy">;

export async function listClients(): Promise<Client[]> {
  const clients = await findDocs(T.clients);
  return clients.sort((a, b) => a.name.localeCompare(b.name));
}

export async function getClient(id: string) {
  return getDoc(T.clients, id);
}

export async function createClient(input: ClientInput, actorId: string) {
  const now = nowISO();
  const id = newId(12);
  await saveDoc(T.clients, { ...input, id, createdAt: now, updatedAt: now, createdBy: actorId });
  return id;
}

export async function updateClient(id: string, input: Partial<ClientInput>) {
  await inTransaction(async (conn) => {
    const updated = await updateDoc(T.clients, id, { ...input, updatedAt: nowISO() }, conn);
    if (!updated) throw new NotFoundError("That client could not be found.");
    if (input.name) {
      // Keep the client name stored on assignments in step.
      const assignments = await findDocs(T.assignments, { client_id: id }, { conn, lock: true });
      for (const assignment of assignments) await saveDoc(T.assignments, { ...assignment, clientName: input.name }, conn);
    }
  });
}

/** Deletes the client record. Assignments keep the client's name as text. */
export async function deleteClient(id: string) {
  await inTransaction(async (conn) => {
    const assignments = await findDocs(T.assignments, { client_id: id }, { conn, lock: true });
    for (const assignment of assignments) await saveDoc(T.assignments, { ...assignment, clientId: null }, conn);
    await deleteDoc(T.clients, id, conn);
  });
}
