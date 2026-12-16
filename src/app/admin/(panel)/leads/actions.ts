"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { readers } from "@/lib/schema";
import { audit } from "@/lib/audit";

export async function setLeadActiveAction(fd: FormData) {
  const me = await requireUser("users.manage_all");
  const id = Number(fd.get("id"));
  const active = fd.get("active") === "1";
  if (!Number.isInteger(id) || id <= 0) return;
  await getDb().update(readers).set({ isActive: active, updatedAt: Date.now() }).where(eq(readers.id, id));
  await audit(me, active ? "reader.activate" : "reader.deactivate", "reader", id);
  revalidatePath("/admin/leads");
}

export async function deleteLeadAction(fd: FormData) {
  const me = await requireUser("users.manage_all");
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id) || id <= 0) return;
  const [r] = await getDb().delete(readers).where(eq(readers.id, id)).returning({ phone: readers.phone });
  if (r) await audit(me, "reader.delete", "reader", id, { phone: r.phone });
  revalidatePath("/admin/leads");
}
