"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useFormAction } from "@/components/admin/useFormAction";
import type { FormState } from "@/lib/forms";
import {
  changePasswordAction, readerLoginAction, readerRegisterAction, saveLocationAction, saveNameAction, saveNotifyAction, saveTopicsAction, toggleSaveAction,
} from "@/app/(site)/profile/actions";

function Msg({ s }: { s: FormState }) {
  if (s?.error) return <p className="pf-msg err" role="alert">{s.error}</p>;
  if (s?.message) return <p className="pf-msg ok" role="status">{s.message}</p>;
  return null;
}

export function AuthForm({ mode, next }: { mode: "login" | "register"; next: string }) {
  const [state, onSubmit, pending] = useFormAction(mode === "login" ? readerLoginAction : readerRegisterAction);
  const qs = next ? `&next=${encodeURIComponent(next)}` : "";
  return (
    <form className="pf-form" onSubmit={onSubmit}>
      <input type="hidden" name="next" value={next} />
      {mode === "register" ? (
        <label>आपका नाम <small>(वैकल्पिक)</small><input name="name" autoComplete="name" maxLength={80} /></label>
      ) : null}
      <label>मोबाइल नंबर
        <span className="pf-phone"><span>+91</span><input name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="10 अंकों का नंबर" maxLength={14} required /></span>
      </label>
      <label>पासवर्ड<input name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "register" ? 6 : undefined} required /></label>
      {mode === "register" ? (
        <label>पासवर्ड दोबारा डालें<input name="confirm" type="password" autoComplete="new-password" minLength={6} required /></label>
      ) : null}
      <Msg s={state} />
      <button className="pf-btn" disabled={pending}>{pending ? "कृपया रुकें…" : mode === "login" ? "लॉगिन करें" : "प्रोफाइल बनाएं"}</button>
      <p className="pf-alt">
        {mode === "login"
          ? <>नया अकाउंट चाहिए? <Link href={`/profile/login?mode=register${qs}`}>रजिस्टर करें</Link></>
          : <>पहले से अकाउंट है? <Link href={`/profile/login?mode=login${qs}`}>लॉगिन करें</Link></>}
      </p>
    </form>
  );
}

export function NameForm({ name }: { name: string }) {
  const [state, onSubmit, pending] = useFormAction(saveNameAction);
  return (
    <form className="pf-form" onSubmit={onSubmit}>
      <label>आपका नाम<input name="name" defaultValue={name} maxLength={80} autoComplete="name" /></label>
      <Msg s={state} />
      <button className="pf-btn" disabled={pending}>सेव करें</button>
    </form>
  );
}

export function LocationForm({ states, cities, stateId, cityId }: {
  states: { id: number; name: string }[];
  cities: { id: number; name: string; stateId: number }[];
  stateId: number | null; cityId: number | null;
}) {
  const [state, onSubmit, pending] = useFormAction(saveLocationAction);
  const [st, setSt] = useState<number | "">(stateId ?? "");
  const list = cities.filter((c) => c.stateId === st);
  return (
    <form className="pf-form" onSubmit={onSubmit}>
      <label>राज्य
        <select name="state" value={st} onChange={(e) => setSt(e.target.value ? Number(e.target.value) : "")}>
          <option value="">राज्य चुनें</option>
          {states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      <label>शहर
        <select name="city" key={st} defaultValue={list.some((c) => c.id === cityId) ? cityId ?? "" : ""} disabled={!st}>
          <option value="">{list.length ? "शहर चुनें" : "इस राज्य में अभी कोई शहर नहीं"}</option>
          {list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <Msg s={state} />
      <button className="pf-btn" disabled={pending}>सेव करें</button>
    </form>
  );
}

export function TopicsForm({ cats, selected }: { cats: { id: number; name: string }[]; selected: number[] }) {
  const [state, onSubmit, pending] = useFormAction(saveTopicsAction);
  return (
    <form className="pf-form" onSubmit={onSubmit}>
      <div className="pf-topics">
        {cats.map((c) => (
          <label key={c.id} className="pf-chip"><input type="checkbox" name="topic" value={c.id} defaultChecked={selected.includes(c.id)} /><span>{c.name}</span></label>
        ))}
      </div>
      <Msg s={state} />
      <button className="pf-btn" disabled={pending}>सेव करें</button>
    </form>
  );
}

export function NotifyForm({ prefs }: { prefs: { breaking: boolean; city: boolean; topics: boolean } }) {
  const [state, onSubmit, pending] = useFormAction(saveNotifyAction);
  const rows: [keyof typeof prefs, string, string][] = [
    ["breaking", "ब्रेकिंग न्यूज़", "बड़ी और ताज़ा खबरें"],
    ["city", "मेरे शहर की खबरें", "आपके चुने हुए शहर और राज्य से"],
    ["topics", "पसंदीदा विषय", "आपके चुने हुए विषयों की खबरें"],
  ];
  return (
    <form className="pf-form" onSubmit={onSubmit}>
      {rows.map(([k, t, d]) => (
        <label key={k} className="pf-switch">
          <span><b>{t}</b><small>{d}</small></span>
          <input type="checkbox" name={k} defaultChecked={prefs[k]} role="switch" />
        </label>
      ))}
      <Msg s={state} />
      <button className="pf-btn" disabled={pending}>सेव करें</button>
    </form>
  );
}

export function PasswordForm() {
  const [state, onSubmit, pending] = useFormAction(changePasswordAction);
  return (
    <form className="pf-form" onSubmit={onSubmit}>
      <label>मौजूदा पासवर्ड<input name="current" type="password" autoComplete="current-password" required /></label>
      <label>नया पासवर्ड<input name="password" type="password" autoComplete="new-password" minLength={6} required /></label>
      <label>नया पासवर्ड दोबारा<input name="confirm" type="password" autoComplete="new-password" minLength={6} required /></label>
      <Msg s={state} />
      <button className="pf-btn" disabled={pending}>पासवर्ड बदलें</button>
    </form>
  );
}

const SIZES: [string, string][] = [["s", "छोटा"], ["m", "सामान्य"], ["l", "बड़ा"], ["xl", "बहुत बड़ा"]];

/** Article text size, kept in this browser (applied before first paint by the layout's script). */
export function FontSizeRow() {
  const [fs, setFs] = useState("m");
  useEffect(() => {
    try { setFs(localStorage.getItem("np-fs") || "m"); } catch { /* storage unavailable */ }
  }, []);
  const pick = (v: string) => {
    setFs(v);
    document.documentElement.dataset.fs = v;
    try { localStorage.setItem("np-fs", v); } catch { /* storage unavailable */ }
  };
  return (
    <div className="pf-sizes" role="radiogroup" aria-label="आर्टिकल फ़ॉन्ट साइज़">
      {SIZES.map(([v, label]) => (
        <button key={v} type="button" role="radio" aria-checked={fs === v} className={fs === v ? "on" : ""} onClick={() => pick(v)} data-fs={v}>{label}</button>
      ))}
    </div>
  );
}

export function DarkModeSwitch() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const r = document.documentElement;
    setDark(r.dataset.theme ? r.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
  }, []);
  const flip = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
    try { localStorage.setItem("np-theme", next ? "dark" : "light"); } catch { /* storage unavailable */ }
  };
  return <input type="checkbox" role="switch" checked={dark} onChange={flip} aria-label="डार्क मोड" />;
}

export function SaveButton({ articleId, initial, loggedIn, next }: { articleId: number; initial: boolean; loggedIn: boolean; next: string }) {
  const [saved, setSaved] = useState(initial);
  const [pending, start] = useTransition();
  const router = useRouter();
  if (!loggedIn) {
    return <Link className="save-btn" href={`/profile/login?next=${encodeURIComponent(next)}`}>☆ सेव करें</Link>;
  }
  return (
    <button
      type="button" className={`save-btn${saved ? " on" : ""}`} disabled={pending} aria-pressed={saved}
      onClick={() => start(async () => {
        const r = await toggleSaveAction(articleId);
        if (!r) return router.push(`/profile/login?next=${encodeURIComponent(next)}`);
        setSaved(r.saved);
      })}
    >{saved ? "★ सेव किया गया" : "☆ सेव करें"}</button>
  );
}
