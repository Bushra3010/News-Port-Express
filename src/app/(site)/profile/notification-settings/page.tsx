import type { Metadata } from "next";
import { NotifyForm } from "@/components/site/ProfileForms";
import { ProfileHead, noIndex, readerOrLogin } from "../ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "नोटिफिकेशन सेटिंग्स", ...noIndex };

export default async function NotifySettings() {
  const me = await readerOrLogin("/profile/notification-settings");
  return (
    <div className="pf">
      <ProfileHead title="नोटिफिकेशन सेटिंग्स" />
      <div className="pf-card">
        <p className="pf-note">चुनें कि आपकी नोटिफिकेशन्स सूची में कौन सी खबरें दिखें।</p>
        <NotifyForm prefs={me.notify} />
      </div>
    </div>
  );
}
