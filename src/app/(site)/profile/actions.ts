"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { articles, categories, cities, districts, readerSaves, readers } from "@/lib/schema";
import { changeReaderPassword, ensureReaderTables, getCurrentReader, loginReader, logoutReader, registerReader } from "@/lib/reader";
import { fbool, fstr, type FormState } from "@/lib/forms";
import { cleanText, toInt } from "@/lib/util";

/** Only same-site paths, so a crafted ?next= cannot send readers elsewhere. */
function safeNext(v: string) {
  return v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/admin") ? v : "/profile";
}

export async function readerLoginAction(_: FormState, fd: FormData): Promise<FormState> {
  const r = await loginReader(fstr(fd, "phone"), String(fd.get("password") ?? ""));
  if (!r.ok) return { error: r.error };
  redirect(safeNext(fstr(fd, "next")));
}

export async function readerRegisterAction(_: FormState, fd: FormData): Promise<FormState> {
  const password = String(fd.get("password") ?? "");
  if (password !== String(fd.get("confirm") ?? "")) return { error: "दोनों पासवर्ड एक जैसे नहीं हैं।" };
  const r = await registerReader({ phone: fstr(fd, "phone"), password, name: cleanText(fd.get("name"), 80) });
  if (!r.ok) return { error: r.error };
  redirect(safeNext(fstr(fd, "next")));
}

export async function readerLogoutAction() {
  await logoutReader();
  redirect("/profile");
}

async function requireReader() {
  const me = await getCurrentReader();
  if (!me) redirect("/profile/login");
  return me;
}

export async function saveNameAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireReader();
  await getDb().update(readers).set({ name: cleanText(fd.get("name"), 80) || null, updatedAt: Date.now() }).where(eq(readers.id, me.id));
  revalidatePath("/profile");
  return { ok: true, message: "नाम सेव हो गया।" };
}

export async function saveLocationAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireReader();
  const cityId = toInt(fd.get("city"));
  let stateId = toInt(fd.get("state"));
  if (cityId) {
    const c = await getDb().select({ stateId: districts.stateId }).from(cities).innerJoin(districts, eq(districts.id, cities.districtId))
      .where(eq(cities.id, cityId)).limit(1).then((r) => r[0]);
    if (!c) return { error: "यह शहर नहीं मिला।" };
    stateId = c.stateId;
  }
  await getDb().update(readers).set({ stateId, cityId, updatedAt: Date.now() }).where(eq(readers.id, me.id));
  revalidatePath("/profile");
  return { ok: true, message: "आपका राज्य और शहर सेव हो गया।" };
}

export async function saveTopicsAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireReader();
  const ids = [...new Set(fd.getAll("topic").map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 40);
  const valid = ids.length
    ? (await getDb().select({ id: categories.id }).from(categories).where(and(inArray(categories.id, ids), isNull(categories.parentId), eq(categories.isActive, true)))).map((r) => r.id)
    : [];
  await getDb().update(readers).set({ topics: JSON.stringify(valid), updatedAt: Date.now() }).where(eq(readers.id, me.id));
  revalidatePath("/profile");
  return { ok: true, message: "आपके पसंदीदा विषय सेव हो गए।" };
}

export async function saveNotifyAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireReader();
  const notify = { breaking: fbool(fd, "breaking"), city: fbool(fd, "city"), topics: fbool(fd, "topics") };
  await getDb().update(readers).set({ notify: JSON.stringify(notify), updatedAt: Date.now() }).where(eq(readers.id, me.id));
  return { ok: true, message: "नोटिफिकेशन सेटिंग्स सेव हो गईं।" };
}

export async function changePasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireReader();
  const next = String(fd.get("password") ?? "");
  if (next !== String(fd.get("confirm") ?? "")) return { error: "दोनों नए पासवर्ड एक जैसे नहीं हैं।" };
  const r = await changeReaderPassword(me.id, String(fd.get("current") ?? ""), next);
  return r.ok ? { ok: true, message: "पासवर्ड बदल गया।" } : { error: r.error };
}

/** Saves or un-saves a story. Returns null when the reader must sign in first. */
export async function toggleSaveAction(articleId: number): Promise<{ saved: boolean } | null> {
  const me = await getCurrentReader();
  if (!me) return null;
  if (!Number.isInteger(articleId) || articleId <= 0) return { saved: false };
  await ensureReaderTables();
  const db = getDb();
  const removed = await db.delete(readerSaves).where(and(eq(readerSaves.readerId, me.id), eq(readerSaves.articleId, articleId))).returning({ id: readerSaves.articleId });
  if (removed.length) {
    revalidatePath("/profile/saved");
    return { saved: false };
  }
  const exists = await db.select({ id: articles.id }).from(articles).where(and(eq(articles.id, articleId), isNull(articles.deletedAt))).limit(1).then((r) => r[0]);
  if (!exists) return { saved: false };
  await db.insert(readerSaves).values({ readerId: me.id, articleId }).onConflictDoNothing();
  revalidatePath("/profile/saved");
  return { saved: true };
}
