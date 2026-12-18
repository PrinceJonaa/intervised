import { catalog } from "../src/catalog.ts";

// The only public operations are submission and a read-free availability check.
// Keep request bodies and customer details out of Worker logs.
type Statement = {
  bind(...args: (string | number | null)[]): Statement;
  first(): Promise<Record<string, unknown> | null>;
};
type Env = {
  DB: {
    prepare(query: string): Statement;
    batch(
      statements: Statement[],
    ): Promise<{ results: Record<string, unknown>[] }[]>;
  };
  LIMIT?: { limit(input: { key: string }): Promise<{ success: boolean }> };
};
const origins = new Set([
  "https://www.intervised.com",
  "https://intervised.com",
  "https://intervised.vercel.app",
]);
const maxBytes = 24000;
const response = (status: number, body: object) =>
  Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
const reject = (status: number, error: string) => response(status, { error });
async function bodyOf(req: Request) {
  if (!req.body || Number(req.headers.get("content-length")) > maxBytes)
    return null;
  const reader = req.body.getReader();
  const buffer = new Uint8Array(maxBytes);
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (size + value.length > maxBytes) {
      await reader.cancel();
      return null;
    }
    buffer.set(value, size);
    size += value.length;
  }
  try {
    return JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(
        buffer.subarray(0, size),
      ),
    );
  } catch {
    return null;
  }
}
const valid = (s: unknown, min: number, max: number): s is string =>
  typeof s === "string" &&
  s.trim().length >= min &&
  s.length <= max &&
  !s.includes("\0");
async function hash(text: string) {
  const bytes = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)),
  );
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
async function handle(req: Request, env: Env) {
  const route = new URL(req.url).pathname;
  if (route === "/api/health" && req.method === "GET") {
    await env.DB.prepare("SELECT id FROM inquiries WHERE 0").first();
    return response(200, { ok: true });
  }
  if (route !== "/api/intake") return reject(404, "Unknown route.");
  if (req.method !== "POST")
    return reject(405, "Submit an inquiry using POST.");
  if (!origins.has(req.headers.get("origin") || ""))
    return reject(403, "Please submit from intervised.com.");
  if (
    req.headers.get("content-type")?.split(";")[0].trim() !== "application/json"
  )
    return reject(415, "Please enable JavaScript to submit.");
  if (
    env.LIMIT &&
    !(
      await env.LIMIT.limit({
        key: req.headers.get("CF-Connecting-IP") || "unknown",
      })
    ).success
  )
    return reject(429, "Too many requests. Please try again in a minute.");
  const data = await bodyOf(req);
  if (!data || typeof data !== "object" || Array.isArray(data) || data.website)
    return reject(400, "Invalid submission.");
  const {
    id,
    slug,
    revision,
    name,
    email,
    details,
    schedule = "",
    timing = "",
    budget = "",
  } = data;
  if (!valid(id, 32, 32) || !/^[0-9a-f]{32}$/.test(id))
    return reject(400, "Please reload this page and retry.");
  const service = catalog.find((s) => s.slug === slug);
  if (!service && slug !== "custom" && slug !== "contact")
    return reject(400, "Choose an available service.");
  if (revision !== (service?.revision ?? 0))
    return reject(
      409,
      "The service changed. Please refresh and review the latest details.",
    );
  if (
    !valid(name, 1, 100) ||
    /[\r\n]/.test(name) ||
    !valid(email, 3, 254) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  )
    return reject(400, "Please enter your name and a valid email address.");
  if (!valid(details, 10, 3000))
    return reject(
      400,
      "Please include between 10 and 3,000 characters of detail.",
    );
  const session = service?.model === "session",
    custom = slug === "custom";
  if (
    !valid(schedule, session ? 1 : 0, session ? 140 : 0) ||
    !valid(timing, 0, custom ? 100 : 0) ||
    !valid(budget, 0, custom ? 100 : 0)
  )
    return reject(400, "Please check your scheduling and budget details.");
  const record = [
    slug,
    revision,
    name.trim(),
    email.trim(),
    details.trim(),
    schedule.trim() || null,
    budget.trim() || null,
    timing.trim() || null,
  ];
  const digest = await hash(JSON.stringify(record));
  const receipt =
    "IV-" + crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
  const write = env.DB.prepare(
    "INSERT INTO inquiries(id,digest,receipt,service,revision,name,email,details,schedule,budget,timing) VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING",
  ).bind(id, digest, receipt, ...record);
  const read = env.DB.prepare(
    "SELECT receipt,digest FROM inquiries WHERE id=?",
  ).bind(id);
  const [, result] = await env.DB.batch([write, read]);
  const saved = result.results[0];
  if (saved.digest !== digest)
    return reject(
      409,
      "A different message has already used this reference. Reload before sending a new request.",
    );
  return response(200, { receipt: saved.receipt });
}
export default {
  async fetch(req: Request, env: Env) {
    try {
      return await handle(req, env);
    } catch {
      return reject(
        503,
        "We couldn’t confirm your request. Please retry or email us.",
      );
    }
  },
};
