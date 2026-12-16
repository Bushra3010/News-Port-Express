import type { Metadata } from "next";
import { listArticles, navCategories } from "@/lib/news";
import { Grid, SectionHead } from "@/components/site/cards";
import { TopicsForm } from "@/components/site/ProfileForms";
import { ProfileHead, noIndex, readerOrLogin } from "../ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "मेरे पसंदीदा विषय", ...noIndex };

export default async function Topics() {
  const me = await readerOrLogin("/profile/topics");
  const cats = await navCategories();
  const mine = cats.filter((c) => me.topics.includes(c.id));
  const feeds = await Promise.all(mine.slice(0, 6).map(async (c) => ({ c, items: await listArticles({ categoryId: c.id }, 4) })));
  return (
    <div className="pf pf-wide">
      <ProfileHead title="मेरे पसंदीदा विषय" />
      <div className="pf-card">
        <p className="pf-note">जिन विषयों की खबरें आप पढ़ना चाहते हैं, उन्हें चुनें।</p>
        <TopicsForm cats={cats.map((c) => ({ id: c.id, name: c.name }))} selected={me.topics} />
      </div>
      {feeds.filter((f) => f.items.length).map(({ c, items }) => (
        <section key={c.id}><SectionHead title={c.name} href={`/${c.slug}`} /><Grid cards={items} /></section>
      ))}
    </div>
  );
}
