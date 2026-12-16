import type { Metadata } from "next";
import { readerCode } from "@/lib/reader";
import { NameForm, PasswordForm } from "@/components/site/ProfileForms";
import { ProfileHead, noIndex, readerOrLogin } from "../ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "मेरा अकाउंट", ...noIndex };

export default async function Account() {
  const me = await readerOrLogin("/profile/account");
  return (
    <div className="pf">
      <ProfileHead title="मेरा अकाउंट" />
      <div className="pf-card">
        <p className="pf-note">मोबाइल: <b>+91 {me.phone}</b> · User ID: <b>{readerCode(me.id)}</b></p>
        <NameForm name={me.name ?? ""} />
      </div>
      <div className="pf-card"><h2 className="pf-h2">पासवर्ड बदलें</h2><PasswordForm /></div>
    </div>
  );
}
