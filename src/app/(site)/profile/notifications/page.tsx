import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentReader } from "@/lib/reader";
import { articleHref, listArticles } from "@/lib/news";
import { timeAgo } from "@/lib/util";
import { ProfileHead, noIndex } from "../ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "नोटिफिकेशन्स", ...noIndex };

export default async function Notifications() {
  const me = await getCurrentReader();
  const [breaking, city, ...topics] = await Promise.all([
    !me || me.notify.breaking ? listArticles({ breaking: true }, 15) : Promise.resolve([]),
    me?.notify.city && (me.cityId || me.stateId) ? listArticles(me.cityId ? { cityId: me.cityId } : { stateId: me.stateId! }, 10) : Promise.resolve([]),
    ...(me?.notify.topics ? me.topics.slice(0, 6).map((id) => listArticles({ categoryId: id }, 5)) : []),
  ]);
  const seen = new Set<number>();
  const all = [...breaking, ...city, ...topics.flat()]
    .filter((a) => (seen.has(a.id) ? false : (seen.add(a.id), true)))
    .sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0))
    .slice(0, 30);
  const list = all.length ? all : await listArticles({}, 15);
  return (
    <div className="pf">
      <ProfileHead title="नोटिफिकेशन्स" />
      {me ? null : <p className="pf-note">अपने शहर और पसंदीदा विषयों की खबरें यहां पाने के लिए <Link href="/profile/login?next=/profile/notifications">लॉगिन करें</Link>।</p>}
      <ul className="pf-notes">
        {list.map((a) => (
          <li key={a.id}>
            <Link href={articleHref(a)}>
              {a.isBreaking ? <em>ब्रेकिंग</em> : a.categoryName ? <em className="c">{a.categoryName}</em> : null}
              <b>{a.title}</b>
              <small>{timeAgo(a.publishedAt)}</small>
            </Link>
          </li>
        ))}
      </ul>
      <p className="pf-note"><Link href="/profile/notification-settings">नोटिफिकेशन सेटिंग्स बदलें ›</Link></p>
    </div>
  );
}
