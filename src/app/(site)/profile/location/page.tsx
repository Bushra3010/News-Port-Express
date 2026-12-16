import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { cities, districts, states } from "@/lib/schema";
import { listArticles } from "@/lib/news";
import { Grid, SectionHead } from "@/components/site/cards";
import { LocationForm } from "@/components/site/ProfileForms";
import { ProfileHead, noIndex, readerOrLogin } from "../ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "अपना राज्य और शहर चुनें", ...noIndex };

export default async function Location() {
  const me = await readerOrLogin("/profile/location");
  const db = getDb();
  const [stateList, cityList, items] = await Promise.all([
    db.select({ id: states.id, name: states.name }).from(states).where(eq(states.isActive, true)).orderBy(asc(states.sortOrder), asc(states.name)),
    db.select({ id: cities.id, name: cities.name, stateId: districts.stateId }).from(cities).innerJoin(districts, eq(districts.id, cities.districtId)).orderBy(asc(cities.name)),
    me.cityId ? listArticles({ cityId: me.cityId }, 8) : me.stateId ? listArticles({ stateId: me.stateId }, 8) : Promise.resolve([]),
  ]);
  const place = cityList.find((c) => c.id === me.cityId)?.name ?? stateList.find((s) => s.id === me.stateId)?.name;
  return (
    <div className="pf pf-wide">
      <ProfileHead title="अपना राज्य और शहर चुनें" />
      <div className="pf-card">
        <LocationForm states={stateList} cities={cityList} stateId={me.stateId} cityId={me.cityId} />
      </div>
      {place && items.length ? <section><SectionHead title={`${place} की खबरें`} /><Grid cards={items} /></section> : null}
    </div>
  );
}
