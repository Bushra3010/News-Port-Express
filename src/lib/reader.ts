import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { getDb, siteUrl } from "./db";
import { loginAttempts, readerSessions, readers } from "./schema";
import { hashPassword, randomToken, sha256, verifyPassword } from "./password";
import { clientIp } from "./auth";
import { READER_DDL } from "./reader-ddl";

/**
 * Reader accounts for the public website: a mobile number and a password.
 * Readers are not admin users. They have their own table, sessions and cookie,
 * and every sign-up is listed in the admin panel under Leads.
 */

const SESSION_DAYS = 90;
const MAX_FAILS = 5;
const LOCK_MINUTES = 15;
const SIGNUPS_PER_IP_PER_HOUR = 10;

let tablesReady = false;

/** Creates the reader tables on first use if the migration has not been run yet. */
export async function ensureReaderTables() {
  if (tablesReady) return;
  const db = getDb();
  const r = await db.execute(sql`select to_regclass('public.reader_saves') is not null as ok`);
  const ok = (r as unknown as { ok: boolean }[])[0]?.ok;
  if (!ok) {
    for (const stmt of READER_DDL) {
      try {
        await db.execute(sql.raw(stmt));
      } catch (e) {
        // Two first requests can race on CREATE ... IF NOT EXISTS; the loser's error is harmless.
        if (!/already exists|duplicate key/i.test(String((e as Error)?.message))) throw e;
      }
    }
  }
  tablesReady = true;
}

export type Reader = {
  id: number;
  phone: string;
  name: string | null;
  stateId: number | null;
  cityId: number | null;
  topics: number[];
  notify: NotifyPrefs;
  createdAt: number;
};

export type NotifyPrefs = { breaking: boolean; city: boolean; topics: boolean };
export const DEFAULT_NOTIFY: NotifyPrefs = { breaking: true, city: true, topics: true };

export const readerCode = (id: number) => `NP${String(id).padStart(6, "0")}`;

/** Accepts 98765 43210, +91 9876543210, 09876543210; returns the 10 digits or null. */
export function normalizePhone(raw: string): string | null {
  let d = String(raw ?? "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

export function readerPasswordProblem(pw: string): string | null {
  if (pw.length < 6) return "पासवर्ड कम से कम 6 अक्षर का होना चाहिए।";
  if (pw.length > 200) return "पासवर्ड बहुत लंबा है।";
  return null;
}

function parseJson<T>(s: string | null | undefined, fallback: T): T {
  try {
    return s ? (JSON.parse(s) as T) : fallback;
  } catch {
    return fallback;
  }
}

function cookieName() {
  return siteUrl().startsWith("https://") ? "__Host-np_reader" : "np_reader";
}

export const getCurrentReader = cache(async (): Promise<Reader | null> => {
  const token = (await cookies()).get(cookieName())?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  await ensureReaderTables();
  const row = await getDb()
    .select({ r: readers })
    .from(readerSessions)
    .innerJoin(readers, eq(readers.id, readerSessions.readerId))
    .where(and(eq(readerSessions.id, await sha256(token)), gt(readerSessions.expiresAt, Date.now())))
    .limit(1).then((r) => r[0]?.r);
  if (!row || !row.isActive) return null;
  const topics = parseJson<unknown>(row.topics, []);
  return {
    id: row.id, phone: row.phone, name: row.name, stateId: row.stateId, cityId: row.cityId, createdAt: row.createdAt,
    topics: Array.isArray(topics) ? topics.filter((n): n is number => Number.isInteger(n)) : [],
    notify: { ...DEFAULT_NOTIFY, ...parseJson<Partial<NotifyPrefs>>(row.notify, {}) },
  };
});

async function startReaderSession(readerId: number) {
  const token = randomToken();
  const expiresAt = Date.now() + SESSION_DAYS * 86_400_000;
  await getDb().insert(readerSessions).values({ id: await sha256(token), readerId, expiresAt });
  (await cookies()).set(cookieName(), token, {
    httpOnly: true, sameSite: "lax", path: "/",
    secure: siteUrl().startsWith("https://"),
    expires: new Date(expiresAt),
  });
}

async function failedRecently(identifier: string, ip: string | null) {
  const since = Date.now() - LOCK_MINUTES * 60_000;
  const db = getDb();
  const [byId, byIp] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(loginAttempts)
      .where(and(eq(loginAttempts.identifier, identifier), eq(loginAttempts.success, false), gt(loginAttempts.createdAt, since)))
      .limit(1).then((r) => r[0]?.n ?? 0),
    ip
      ? db.select({ n: sql<number>`count(*)::int` }).from(loginAttempts)
        .where(and(eq(loginAttempts.ip, ip), eq(loginAttempts.success, false), gt(loginAttempts.createdAt, since)))
        .limit(1).then((r) => r[0]?.n ?? 0)
      : 0,
  ]);
  return byId >= MAX_FAILS || byIp >= MAX_FAILS * 4;
}

export type ReaderResult = { ok: true } | { ok: false; error: string };

export async function registerReader(input: { phone: string; password: string; name: string }): Promise<ReaderResult> {
  const phone = normalizePhone(input.phone);
  if (!phone) return { ok: false, error: "सही 10 अंकों का मोबाइल नंबर डालें।" };
  const problem = readerPasswordProblem(input.password);
  if (problem) return { ok: false, error: problem };
  await ensureReaderTables();
  const db = getDb();
  const ip = await clientIp();
  if (ip) {
    const r = await db.select({ n: sql<number>`count(*)::int` }).from(readers)
      .where(and(eq(readers.signupIp, ip), gt(readers.createdAt, Date.now() - 3_600_000))).limit(1).then((r) => r[0]?.n ?? 0);
    if (r >= SIGNUPS_PER_IP_PER_HOUR) return { ok: false, error: "बहुत सारे रजिस्ट्रेशन हुए हैं। थोड़ी देर बाद कोशिश करें।" };
  }
  const exists = await db.select({ id: readers.id }).from(readers).where(eq(readers.phone, phone)).limit(1).then((r) => r[0]);
  if (exists) return { ok: false, error: "यह मोबाइल नंबर पहले से रजिस्टर है। लॉगिन करें।" };
  const inserted = await db.insert(readers)
    .values({ phone, name: input.name || null, passwordHash: await hashPassword(input.password), signupIp: ip, lastLoginAt: Date.now() })
    .onConflictDoNothing()
    .returning({ id: readers.id });
  if (!inserted[0]) return { ok: false, error: "यह मोबाइल नंबर पहले से रजिस्टर है। लॉगिन करें।" };
  await startReaderSession(inserted[0].id);
  return { ok: true };
}

export async function loginReader(rawPhone: string, password: string): Promise<ReaderResult> {
  const phone = normalizePhone(rawPhone);
  if (!phone || !password) return { ok: false, error: "मोबाइल नंबर और पासवर्ड डालें।" };
  await ensureReaderTables();
  const identifier = `reader:${phone}`;
  const ip = await clientIp();
  if (await failedRecently(identifier, ip)) return { ok: false, error: `बहुत सारी गलत कोशिशें। ${LOCK_MINUTES} मिनट बाद फिर कोशिश करें।` };
  const db = getDb();
  const r = await db.select().from(readers).where(eq(readers.phone, phone)).limit(1).then((r) => r[0]);
  const ok = !!r && (await verifyPassword(password, r.passwordHash));
  await db.insert(loginAttempts).values({ identifier, ip, success: ok && !!r?.isActive });
  if (!ok || !r) return { ok: false, error: "मोबाइल नंबर या पासवर्ड गलत है।" };
  if (!r.isActive) return { ok: false, error: "यह अकाउंट बंद कर दिया गया है।" };
  await startReaderSession(r.id);
  await db.update(readers).set({ lastLoginAt: Date.now() }).where(eq(readers.id, r.id));
  await db.delete(readerSessions).where(lt(readerSessions.expiresAt, Date.now()));
  return { ok: true };
}

export async function logoutReader() {
  const jar = await cookies();
  const token = jar.get(cookieName())?.value;
  if (token) {
    await ensureReaderTables();
    await getDb().delete(readerSessions).where(eq(readerSessions.id, await sha256(token)));
  }
  jar.delete(cookieName());
}

export async function changeReaderPassword(readerId: number, current: string, next: string): Promise<ReaderResult> {
  const problem = readerPasswordProblem(next);
  if (problem) return { ok: false, error: problem };
  const db = getDb();
  const r = await db.select().from(readers).where(eq(readers.id, readerId)).limit(1).then((r) => r[0]);
  if (!r || !(await verifyPassword(current, r.passwordHash))) return { ok: false, error: "मौजूदा पासवर्ड गलत है।" };
  await db.update(readers).set({ passwordHash: await hashPassword(next), updatedAt: Date.now() }).where(eq(readers.id, readerId));
  return { ok: true };
}
