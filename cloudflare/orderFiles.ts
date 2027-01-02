import type { Env } from "./worker.ts";
// One immutable source file per funded order. No public object names or inline rendering.
export async function orderFile(
  req: Request,
  env: Env,
  hash: (value: string) => Promise<string>,
) {
  const bucket = env.MEDIA;
  const denied = (status = 403) =>
    new Response(null, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  if (req.method !== "POST" || !bucket) return denied();
  const id = req.headers.get("X-Order") || "";
  if (!/^[a-f0-9-]{36}$/.test(id)) return denied();
  const path = "store/intake/" + id;
  if (req.headers.get("X-Operation") === "download") {
    const session = req.headers
      .get("cookie")
      ?.match(/(?:^|;\s*)__Host-review=([a-f0-9]{64})(?:;|$)/)?.[1];
    if (
      !session ||
      !(await env.DB.prepare(
        "SELECT 1 FROM member_sessions s JOIN studio_members m USING(principal) JOIN studio_owners o USING(principal) WHERE s.digest=? AND m.active AND o.active AND s.expires>unixepoch()",
      )
        .bind(await hash(session))
        .first())
    )
      return denied();
    const file = await bucket.get(path);
    if (!file) return denied(404);
    return new Response(file.body, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": "attachment",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  }
  const token = req.headers.get("X-Order-Key") || "";
  const length = Number(req.headers.get("Content-Length"));
  if (!length || length > 4_000_000) return denied(413);
  if (
    !/^[a-f0-9]{64}$/.test(token) ||
    !(await env.DB.prepare(
      "SELECT 1 FROM studio_orders WHERE id=? AND access_hash=? AND status='paid' AND refunded=0",
    )
      .bind(id, await hash(token))
      .first())
  )
    return denied();
  const file = new Uint8Array(await req.arrayBuffer());
  if (file.length !== length) return denied(400);
  const result = await bucket.put(path, file, {
    onlyIf: { etagDoesNotMatch: "*" },
  });
  return denied(result ? 201 : 409);
}
