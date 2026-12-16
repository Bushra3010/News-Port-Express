import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentReader } from "@/lib/reader";
import { AuthForm } from "@/components/site/ProfileForms";
import { ProfileHead, noIndex } from "../ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "लॉगिन / रजिस्टर", ...noIndex };

export default async function ReaderLogin({ searchParams }: { searchParams: Promise<{ mode?: string; next?: string }> }) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "";
  if (await getCurrentReader()) redirect(next || "/profile");
  const mode = sp.mode === "register" ? "register" : "login";
  const qs = next ? `&next=${encodeURIComponent(next)}` : "";
  return (
    <div className="pf">
      <ProfileHead title={mode === "login" ? "लॉगिन" : "प्रोफाइल बनाएं"} />
      <div className="pf-card">
        <div className="tabs pf-tabs">
          <Link href={`/profile/login?mode=login${qs}`} className={mode === "login" ? "on" : ""}>लॉगिन</Link>
          <Link href={`/profile/login?mode=register${qs}`} className={mode === "register" ? "on" : ""}>रजिस्टर करें</Link>
        </div>
        <p className="pf-note">
          {mode === "login"
            ? "अपने मोबाइल नंबर और पासवर्ड से लॉगिन करें।"
            : "मोबाइल नंबर और पासवर्ड सेट करके अपनी प्रोफाइल बनाएं। अपनी पसंद के विषय, शहर और सेव की गई खबरें एक जगह पाएं।"}
        </p>
        <AuthForm key={mode} mode={mode} next={next} />
      </div>
    </div>
  );
}
