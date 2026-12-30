import "server-only";
import { countDocs, deleteDoc, findDocs, getDoc, inTransaction, query, saveDoc, updateDoc } from "@/lib/data/db";
import { T, nowISO } from "@/lib/data/core";
import { newId } from "@/lib/ids";
import { DEFAULT_CATEGORIES, type Track } from "@/lib/constants";
import type { Category } from "@/lib/types";

/** Seeds the Primeresearch service lines the first time categories are read. */
async function seedIfEmpty() {
  if ((await countDocs(T.categories)) > 0) return;
  const now = nowISO();
  await inTransaction(async (conn) => {
    // Re-check under the transaction so two first visits do not both seed.
    const rows = await query("SELECT COUNT(*) AS total FROM categories FOR UPDATE", [], conn);
    if (Number(rows[0]?.total ?? 0) > 0) return;
    for (const [index, category] of DEFAULT_CATEGORIES.entries()) {
      await saveDoc(
        T.categories,
        { id: category.id, name: category.name, track: category.track, description: category.description, active: true, order: index, createdAt: now },
        conn,
      );
    }
  });
}

export async function listCategories({ includeInactive = false } = {}): Promise<Category[]> {
  await seedIfEmpty();
  const categories = await findDocs(T.categories);
  return categories
    .filter((category) => includeInactive || category.active)
    .sort((a, b) => (a.track === b.track ? a.order - b.order || a.name.localeCompare(b.name) : a.track === "corporate" ? -1 : 1));
}

export async function getCategory(id: string) {
  return getDoc(T.categories, id);
}

export async function createCategory(input: { name: string; track: Track; description: string }) {
  const order = await countDocs(T.categories);
  const id = newId(10);
  await saveDoc(T.categories, { id, ...input, active: true, order, createdAt: nowISO() });
  return id;
}

export async function updateCategory(id: string, patch: Partial<Pick<Category, "name" | "track" | "description" | "active" | "order">>) {
  await inTransaction(async (conn) => {
    await updateDoc(T.categories, id, patch, conn);
    if (patch.name) {
      // Assignments keep the category name for reports, so keep it in step.
      const assignments = await findDocs(T.assignments, { category_id: id }, { conn, lock: true });
      for (const assignment of assignments) await saveDoc(T.assignments, { ...assignment, categoryName: patch.name }, conn);
    }
  });
}

/** Deletes a category that no assignment uses. Returns false when it is in use. */
export async function deleteCategory(id: string) {
  if ((await countDocs(T.assignments, { category_id: id })) > 0) return false;
  await deleteDoc(T.categories, id);
  return true;
}
