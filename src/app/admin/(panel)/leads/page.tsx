import Link from "next/link";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { can, requirePage } from "@/lib/auth";
import { readerCode } from "@/lib/reader";
import { cleanText } from "@/lib/util";
import { fmtIst, istDayStart, leadStats, listLeads } from "./data";
import { deleteLeadAction, setLeadActiveAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Leads" };
const PER = 50;

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ q?: string; from?: string; to?: string; page?: string }> }) {
  const me = await requirePage(undefined, { any: ["users.manage", "users.manage_all"] });
  const sp = await searchParams;
  const q = cleanText(sp.q, 60);
  const fromS = typeof sp.from === "string" ? sp.from : "";
  const toS = typeof sp.to === "string" ? sp.to : "";
  const to = istDayStart(toS);
  const filter = { q, from: istDayStart(fromS), to: to ? to + 86_400_000 : null };
  const page = Math.max(1, Number(sp.page) || 1);
  const [rows, stats] = await Promise.all([listLeads(filter, PER, (page - 1) * PER), leadStats(filter)]);
  const pages = Math.ceil(stats.matching / PER);
  const qs = new URLSearchParams(Object.entries({ q, from: fromS, to: toS }).filter(([, v]) => v)).toString();
  const admin = can(me, "users.manage_all");

  return (
    <>
      <div className="head">
        <div><h1>Leads</h1><p>Readers who created a profile on the website with their mobile number. Newest first.</p></div>
        <a className="btn" href={`/admin/api/leads${qs ? `?${qs}` : ""}`}>⬇ Download CSV</a>
      </div>
      <div className="stats">
        <div className="stat"><span>Total leads</span><b>{stats.total}</b></div>
        <div className="stat hl"><span>Today</span><b>{stats.today}</b></div>
        <div className="stat"><span>Last 7 days</span><b>{stats.week}</b></div>
      </div>
      <form className="row card" style={{ padding: 12 }}>
        <input type="search" name="q" defaultValue={q} placeholder="Search mobile number or name" style={{ flex: 1, minWidth: 180 }} />
        <label className="row" style={{ gap: 6 }}>From <input type="date" name="from" defaultValue={fromS} /></label>
        <label className="row" style={{ gap: 6 }}>To <input type="date" name="to" defaultValue={toS} /></label>
        <button className="btn ghost">Filter</button>
        {qs ? <Link className="btn ghost" href="/admin/leads">Clear</Link> : null}
      </form>
      {rows.length ? (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Mobile</th><th>Name</th><th className="hide-m">City / State</th><th>Registered (IST)</th><th className="hide-m">Last login</th><th className="hide-m">Saved</th>{admin ? <th /> : null}</tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id} style={r.isActive ? undefined : { opacity: 0.55 }}>
                <td style={{ whiteSpace: "nowrap" }}>
                  <a className="t" href={`tel:+91${r.phone}`}>+91 {r.phone.slice(0, 5)} {r.phone.slice(5)}</a>
                  <span className="sub">{readerCode(r.id)}{r.isActive ? "" : " · deactivated"}</span>
                  <span className="acts"><a href={`https://wa.me/91${r.phone}`} target="_blank" rel="noopener noreferrer">WhatsApp</a></span>
                </td>
                <td>{r.name || <span className="sub">—</span>}</td>
                <td className="hide-m">{[r.cityName, r.stateName].filter(Boolean).join(", ") || <span className="sub">—</span>}</td>
                <td style={{ whiteSpace: "nowrap" }}>{fmtIst(r.createdAt)}</td>
                <td className="hide-m" style={{ whiteSpace: "nowrap" }}>{fmtIst(r.lastLoginAt)}</td>
                <td className="hide-m">{r.saves}</td>
                {admin ? (
                  <td><div className="acts">
                    <form action={setLeadActiveAction}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="active" value={r.isActive ? "0" : "1"} /><button className="btn ghost sm">{r.isActive ? "Deactivate" : "Activate"}</button></form>
                    <form action={deleteLeadAction}><input type="hidden" name="id" value={r.id} /><ConfirmButton className="btn red sm" title="Delete this lead and its account" message={`Delete the lead +91 ${r.phone} and the reader account? This cannot be undone.`}>Delete</ConfirmButton></form>
                  </div></td>
                ) : null}
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : (
        <div className="card"><p style={{ margin: 0 }}>{stats.total ? "No leads match this filter." : "No leads yet. When a reader creates a profile on the website at /profile, their mobile number appears here."}</p></div>
      )}
      {pages > 1 ? (
        <div className="pager">
          {page > 1 ? <Link href={`/admin/leads?${qs ? `${qs}&` : ""}page=${page - 1}`}>‹ Newer</Link> : null}
          <span className="cur">Page {page} of {pages}</span>
          {page < pages ? <Link href={`/admin/leads?${qs ? `${qs}&` : ""}page=${page + 1}`}>Older ›</Link> : null}
        </div>
      ) : null}
    </>
  );
}
