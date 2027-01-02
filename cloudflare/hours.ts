import type { Env } from "./worker.ts";
export async function settings(env: Env) {
  const row = await env.DB.prepare("SELECT * FROM store_hours WHERE id=1").first();
  return {
    days: String(row?.days ?? "12345"),
    open: Number(row?.opens ?? 10),
    close: Number(row?.closes ?? 20),
    notice: Number(row?.notice ?? 2),
    licensed: row?.licensed === 1,
  };
}
