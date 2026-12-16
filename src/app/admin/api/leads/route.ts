import { can } from "@/lib/auth";
import { apiUser, deny } from "@/lib/admin-api";
import { readerCode } from "@/lib/reader";
import { cleanText } from "@/lib/util";
import { audit } from "@/lib/audit";
import { fmtIst, istDayStart, listLeads } from "../../(panel)/leads/data";

export const dynamic = "force-dynamic";

/** CSV of leads for the current filter. Cells that could start a spreadsheet formula are neutralised. */
const cell = (v: unknown) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export async function GET(req: Request) {
  const user = await apiUser(req);
  if (user instanceof Response) return user;
  if (!can(user, "users.manage") && !can(user, "users.manage_all")) return deny();
  const u = new URL(req.url);
  const to = istDayStart(u.searchParams.get("to") ?? undefined);
  const rows = await listLeads({ q: cleanText(u.searchParams.get("q"), 60), from: istDayStart(u.searchParams.get("from") ?? undefined), to: to ? to + 86_400_000 : null }, 50_000);
  await audit(user, "reader.export", "reader", null, { rows: rows.length });
  const head = ["User ID", "Mobile (+91)", "Name", "City", "State", "Registered (IST)", "Last login (IST)", "Saved stories", "Active"];
  const lines = rows.map((r) => [readerCode(r.id), r.phone, r.name, r.cityName, r.stateName, fmtIst(r.createdAt), fmtIst(r.lastLoginAt), r.saves, r.isActive ? "yes" : "no"].map(cell).join(","));
  const body = "﻿" + [head.map(cell).join(","), ...lines].join("\r\n");
  return new Response(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="newsport-leads-${new Date().toISOString().slice(0, 10)}.csv"`,
      "cache-control": "no-store",
    },
  });
}
