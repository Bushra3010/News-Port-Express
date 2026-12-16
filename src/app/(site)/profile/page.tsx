import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentReader, readerCode } from "@/lib/reader";
import { getSettings } from "@/lib/settings";
import { listArticles } from "@/lib/news";
import { DarkModeSwitch, FontSizeRow } from "@/components/site/ProfileForms";
import { readerLogoutAction } from "./actions";
import { PIcon, ProfileHead, noIndex } from "./ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "प्रोफाइल", ...noIndex };

export default async function ProfilePage() {
  const [me, { site }, breaking] = await Promise.all([getCurrentReader(), getSettings(), listArticles({ breaking: true }, 6)]);
  const fresh = breaking.filter((a) => (a.publishedAt ?? 0) > Date.now() - 86_400_000).length;
  const gate = (href: string) => (me ? href : `/profile/login?next=${encodeURIComponent(href)}`);

  return (
    <div className="pf">
      <ProfileHead title="प्रोफाइल" back="/" />

      <div className="pf-me">
        <div>
          <b>{me ? me.name || "मेरा प्रोफाइल" : "मेरा प्रोफाइल"}</b>
          {me ? <span>+91 {me.phone.slice(0, 5)} {me.phone.slice(5)} · User ID: {readerCode(me.id)}</span> : <span>लॉगिन करें और अपनी पसंद की खबरें पाएं</span>}
        </div>
        {me ? (
          <form action={readerLogoutAction}><button className="pf-login ghost">लॉगआउट</button></form>
        ) : (
          <Link className="pf-login" href="/profile/login">लॉगिन</Link>
        )}
      </div>

      <nav className="pf-list" aria-label="प्रोफाइल">
        <button type="button" data-toast="प्रीमियम मेंबरशिप जल्द आ रही है।"><span>प्रीमियम मेंबरशिप कूपन</span><PIcon name="coupon" /></button>
        <Link href="/profile/notifications"><span>नोटिफिकेशन्स {fresh ? <em className="pf-badge">{fresh >= 5 ? "5+" : fresh}</em> : null}</span><PIcon name="bell" /></Link>
        {site.epaperUrl
          ? <a href={site.epaperUrl} target="_blank" rel="noopener"><span>ई-पेपर</span><PIcon name="paper" /></a>
          : <button type="button" data-toast="ई-पेपर जल्द उपलब्ध होगा।"><span>ई-पेपर</span><PIcon name="paper" /></button>}
        <Link href={gate("/profile/location")}><span>अपना राज्य और शहर चुनें</span><PIcon name="pin" /></Link>
        <Link href={gate("/profile/topics")}><span>मेरे पसंदीदा विषय</span><PIcon name="topics" /></Link>
        <Link href={gate("/profile/saved")}><span>सेव</span><PIcon name="bookmark" /></Link>
        <Link href={gate("/profile/notification-settings")}><span>नोटिफिकेशन सेटिंग्स</span><PIcon name="gear" /></Link>
        <label className="pf-row"><span>डार्क मोड</span><span className="pf-end"><DarkModeSwitch /><PIcon name="moon" /></span></label>
        <div className="pf-row pf-col"><span className="pf-rowt"><span>आर्टिकल फ़ॉन्ट साइज़</span><PIcon name="font" /></span><FontSizeRow /></div>
        {me ? <Link href="/profile/account"><span>मेरा अकाउंट और पासवर्ड</span><PIcon name="user" /></Link> : null}
      </nav>
    </div>
  );
}
