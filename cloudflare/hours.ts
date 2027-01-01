import type { Env } from "./worker.ts";
export async function settings(env: Env) {
  const row = await env.DB.prepare(
    "SELECT * FROM store_hours WHERE id=1",
  ).first();
  return {
    days: String(row?.days ?? ""),
    open: Number(row?.opens ?? 10),
    close: Number(row?.closes ?? 22),
    licensed: row?.licensed === 1,
  };
}
