import { useEffect, useState } from "react";
import { INITIAL_E11_CATALOG, type CatalogItem, type SlotWindow } from "./e11";

export const sessionIds = ["recording-1h", "recording-2h", "recording-4h", "complete-song-package"];
export const money = (cents: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
export const nyDate = (date = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);

export function useSessions() {
  const [store,setStore]=useState<{licensed:boolean;scheduled:boolean;days:string;open:number;close:number;notice:number}|null>(null);
  const [catalog, setCatalog] = useState(INITIAL_E11_CATALOG);
  const [state, setState] = useState<"loading" | "live" | "offline">("loading");
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let active = true;
    void fetch("/api/catalog", { cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw Error();
        const {items,store:settings} = await response.json();
        if (!Array.isArray(items)) throw Error();
        if (active) {
          setStore(settings??null);
          setCatalog(items.filter((item: CatalogItem) => item && Array.isArray(item.resources)));
          setState("live");
        }
      }).catch(() => { if (active) setState("offline"); })
      .finally(() => clearTimeout(timer));
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, []);
  const services = sessionIds.map(id => catalog.find(item => item.slug === id))
    .filter((item): item is CatalogItem => !!item && item.state === "published" &&
      !item.quoteOnly && item.priceCents > 0 && item.resources.includes("studio-a") && item.durationMin > 0);
  return {catalog, services, state,store};
}

export async function openings(day: string, service: CatalogItem, signal?: AbortSignal,store=false): Promise<SlotWindow[]> {
  const query = new URLSearchParams({resource:"studio-a", date:day, duration:String(service.durationMin), buffer:String(service.bufferMin)});
  if(store)query.set("store","1");
  const response = await fetch("/api/availability?" + query, {cache:"no-store", signal});
  if (!response.ok) throw Error();
  const data = await response.json();
  if (!Array.isArray(data.slots) || (data.date && data.date !== day)) throw Error();
  return data.slots.filter((s: SlotWindow) => Date.parse(s.startUtc) > Date.now() && nyDate(new Date(s.startUtc)) === day);
}

export type StudioHold = {id:string; service_slug:string; start_utc:string; end_utc:string; hold_expires:number};
export async function studioAction(action:string, fields: Record<string,string> = {}) {
  const response = await fetch("/api/session", {
    method:"POST", cache:"no-store", headers:{"Content-Type":"application/json"},
    body: JSON.stringify({action,...fields}), signal: AbortSignal.timeout(12000),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Unable to verify this hold.");
  return data;
}
