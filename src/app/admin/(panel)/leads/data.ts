import "server-only";
import { desc, eq, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { cities, readers, readerSaves, states } from "@/lib/schema";
import { ensureReaderTables } from "@/lib/reader";

export type LeadFilter = { q?: string; from?: number | null; to?: number | null };

function where(f: LeadFilter): SQL | undefined {
  const c: SQL[] = [];
  const q = f.q?.replace(/[%_]/g, "");
  if (q) c.push(sql`(${readers.phone} LIKE ${`%${q.replace(/\D/g, "") || q}%`} OR ${readers.name} ILIKE ${`%${q}%`})`);
  if (f.from) c.push(sql`${readers.createdAt} >= ${f.from}`);
  if (f.to) c.push(sql`${readers.createdAt} < ${f.to}`);
  return c.length ? sql.join(c, sql` AND `) : undefined;
}

export async function listLeads(f: LeadFilter, limit: number, offset = 0) {
  await ensureReaderTables();
  return getDb()
    .select({
      id: readers.id, phone: readers.phone, name: readers.name, isActive: readers.isActive,
      stateName: states.name, cityName: cities.name, topics: readers.topics,
      createdAt: readers.createdAt, lastLoginAt: readers.lastLoginAt, signupIp: readers.signupIp,
      saves: sql<number>`(SELECT count(*)::int FROM ${readerSaves} s WHERE s.reader_id = ${readers.id})`,
    })
    .from(readers)
    .leftJoin(states, eq(states.id, readers.stateId))
    .leftJoin(cities, eq(cities.id, readers.cityId))
    .where(where(f))
    .orderBy(desc(readers.createdAt), desc(readers.id))
    .limit(limit)
    .offset(offset);
}

export async function leadStats(f: LeadFilter) {
  await ensureReaderTables();
  const dayStart = (() => {
    const ist = new Date(Date.now() + 5.5 * 3_600_000);
    return Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - 5.5 * 3_600_000;
  })();
  const r = await getDb()
    .select({
      total: sql<number>`count(*)::int`,
      matching: sql<number>`count(*) FILTER (WHERE ${where(f) ?? sql`true`})::int`,
      today: sql<number>`count(*) FILTER (WHERE ${readers.createdAt} >= ${dayStart})::int`,
      week: sql<number>`count(*) FILTER (WHERE ${readers.createdAt} >= ${Date.now() - 7 * 86_400_000})::int`,
    })
    .from(readers)
    .limit(1).then((r) => r[0]);
  return r ?? { total: 0, matching: 0, today: 0, week: 0 };
}

/** yyyy-mm-dd (IST) → epoch ms at the start of that day. */
export function istDayStart(v: string | undefined): number | null {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const t = Date.parse(`${v}T00:00:00+05:30`);
  return Number.isNaN(t) ? null : t;
}

export const fmtIst = (ms: number | null) =>
  ms ? new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(ms) : "—";
