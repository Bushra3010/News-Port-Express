import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { readerSaves } from "@/lib/schema";
import { articlesByIds } from "@/lib/news";
import { Grid } from "@/components/site/cards";
import { ProfileHead, noIndex, readerOrLogin } from "../ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "सेव की गई खबरें", ...noIndex };

export default async function Saved() {
  const me = await readerOrLogin("/profile/saved");
  const ids = (await getDb().select({ id: readerSaves.articleId }).from(readerSaves).where(eq(readerSaves.readerId, me.id)).orderBy(desc(readerSaves.createdAt)).limit(100)).map((r) => r.id);
  const cards = await articlesByIds(ids);
  return (
    <div className="pf pf-wide">
      <ProfileHead title="सेव की गई खबरें" />
      {cards.length ? <Grid cards={cards} /> : (
        <p className="empty">अभी आपने कोई खबर सेव नहीं की है। किसी भी खबर पर <b>☆ सेव करें</b> दबाएं, वह यहां दिखेगी। <Link href="/latest" style={{ color: "var(--orange)", fontWeight: 700 }}>ताज़ा खबरें देखें ›</Link></p>
      )}
    </div>
  );
}
