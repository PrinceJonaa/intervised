import { publicAvailability } from "../cloudflare/e11.ts";
import { createHmac } from "node:crypto";
import { webhook } from "../cloudflare/e05.ts";
import { orderFile } from "../cloudflare/orderFiles.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Miniflare } from "miniflare";
import { offers, groups } from "../src/offers.ts";
import { orderAction, settle } from "../cloudflare/orders.ts";
import { version } from "../src/license.ts";
import type { Env } from "../cloudflare/worker.ts";
import { nyLocalToUtcIso } from "../src/e11.ts";
test("E12 | eight artist tiers and unique keys", () => {
  assert.equal(new Set(offers.map((c) => c.slug)).size, offers.length);
  assert.deepEqual(
    offers
      .filter((c) => groups[c.slug] === "Artist websites")
      .map((c) => c.priceCents / 100),
    [49, 99, 199, 349, 599, 999, 1799, 2999],
  );
});
test("E12 | guest licenses, price integrity, slot race, verified payments, refunds and expiry", async () => {
  const mf = new Miniflare({
    modules: true,
    script: readFileSync(".local/worker.mjs", "utf8"),
    d1Databases: ["DB"],
    r2Buckets: ["MEDIA"],
    compatibilityDate: "2026-06-01",
  });
  const real = global.fetch;
  try {
    const db = await mf.getD1Database("DB");
    await db.batch(
      readFileSync("cloudflare/inquiries.sql", "utf8")
        .split(";")
        .filter((s) => s.trim())
        .map((s) => db.prepare(s)),
    );
    await db
      .prepare(
        "INSERT INTO store_hours VALUES(1,'0123456',2,10,22,1,'fixture',unixepoch())",
      )
      .run();
    const env: Env = {
      DB: db as unknown as Env["DB"],
      MEDIA: (await mf.getR2Bucket("MEDIA")) as unknown as Env["MEDIA"],
      SQUARE_LOCATION: "loc",
      SQUARE_MERCHANT: "merchant",
      SQUARE_WEBHOOK_KEY: "fixture",
      SQUARE_WEBHOOK_URL: "https://test.invalid/api/square",
      SQUARE_SANDBOX_TOKEN: "fixture",
    };
    await db.prepare("DELETE FROM store_hours").run();
    const first = new Date(Date.now() + 4 * 86400000);
    const monday = new Date(+first + ((8 - first.getUTCDay()) % 7) * 86400000);
    const times = async (date: Date) =>
      (
        await (
          await publicAvailability(
            new Request(
              "https://example.org/api/availability?store=1&duration=120&date=" +
                date.toISOString().slice(0, 10),
            ),
            env,
          )
        ).json()
      ).slots;
    const weekday = await times(monday);
    assert.equal(weekday.length, 9);
    assert.equal(
      weekday[0].startUtc,
      nyLocalToUtcIso(monday.toISOString().slice(0, 10), "10:00"),
    );
    assert.equal(
      weekday.at(-1).endUtc,
      nyLocalToUtcIso(monday.toISOString().slice(0, 10), "20:00"),
    );
    assert.deepEqual(await times(new Date(+monday - 86400000)), []);
    assert.deepEqual(await times(new Date(+monday - 2 * 86400000)), []);
    await db
      .prepare(
        "INSERT INTO store_hours VALUES(1,'0123456',2,10,22,1,'fixture',unixepoch())",
      )
      .run();
    let links = 0;
    global.fetch = async (url, init) => {
      if (!String(url).startsWith("https://connect.squareupsandbox.com/"))
        return real(url, init);
      if (String(url).endsWith("/payments/pay1"))
        return Response.json({
          payment: {
            id: "pay1",
            order_id: "order1",
            location_id: "loc",
            status: "COMPLETED",
            amount_money: { currency: "USD", amount: 4000 },
          },
        });
      if (String(url).endsWith("/locations/loc"))
        return Response.json({
          location: {
            id: "loc",
            merchant_id: "merchant",
            status: "ACTIVE",
            currency: "USD",
            capabilities: ["CREDIT_CARD_PROCESSING"],
          },
        });
      assert.equal(
        JSON.parse(String(init?.body)).quick_pay.price_money.amount,
        4000,
      );
      links++;
      return Response.json({
        payment_link: {
          id: "link",
          order_id: "order" + links,
          url: "https://square.link/test",
        },
      });
    };
    const day = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
    const call = (k: string, data: object) =>
      orderAction(
        env,
        "",
        {
          op: "buy",
          name: "Example",
          email: "test@example.org",
          accept: "yes",
          token: k.repeat(64),
          percent: "50",
          slug: "recording-2h",
          total: "8000",
          start: nyLocalToUtcIso(day, "11:00"),
          ...data,
        },
        async (s) => "hash-" + s,
      );
    await db.prepare("UPDATE store_hours SET days='',licensed=0").run();
    assert.equal(
      (await call("a", { slug: "step-dad", version, track: "all" })).status,
      409,
    );
    assert.equal((await call("b", {})).status, 409);
    await db.prepare("UPDATE store_hours SET days='0123456',licensed=1").run();
    assert.equal(
      (await call("a", { slug: "step-dad", version, track: "all" })).status,
      200,
    );
    assert.equal(
      (await (await call("a", { op: "read" })).json()).order.status,
      "licensed",
    );
    assert.equal((await call("b", { op: "read" })).status, 404);
    assert.equal((await call("a", { op: "orders" })).status, 403);
    assert.equal((await call("b", { total: "1" })).status, 409);
    assert.equal((await call("b", { extras: "epk" })).status, 409);
    const results = await Promise.all(["b", "c"].map((k) => call(k, {})));
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    const k = results[0].ok ? "b" : "c";
    assert.equal((await call(k, {})).status, 200);
    assert.equal(links, 1);
    const verify = (n: number, amount = 4000, refund = 0) =>
      settle(env, "order" + n, "pay" + n, async () => ({
        payment: {
          id: "pay" + n,
          order_id: "order" + n,
          location_id: "loc",
          status: "COMPLETED",
          amount_money: { amount, currency: "USD" },
          refunded_money: { amount: refund },
        },
      }));
    await assert.rejects(verify(1, 1));
    const event = JSON.stringify({
      event_id: "test",
      merchant_id: "merchant",
      type: "payment.updated",
      data: {
        object: {
          payment: { id: "pay1", order_id: "order1", status: "COMPLETED" },
        },
      },
    });
    const url = env.SQUARE_WEBHOOK_URL!;
    const signed = (body: string) =>
      webhook(
        new Request(url, {
          method: "POST",
          headers: {
            "x-square-hmacsha256-signature": createHmac("sha256", "fixture")
              .update(url + event)
              .digest("base64"),
          },
          body,
        }),
        env,
      );
    assert.equal((await signed(event + " ")).status, 403);
    assert.equal((await signed(event)).status, 200);
    assert.equal((await signed(event)).status, 200);
    const read = async (k: string) =>
      (await (await call(k, { op: "read" })).json()).order;
    assert.equal((await read(k)).appointment, "confirmed");
    const id = (await read(k)).id;
    const upload = async (token: string, operation = "upload") =>
      (
        await orderFile(
          new Request("https://example.org/api/media", {
            method: "POST",
            body: "abc",
            headers: {
              "X-Order": id,
              "X-Order-Key": token.repeat(64),
              "Content-Length": "3",
              "X-Operation": operation,
            },
          }),
          env,
          async (s) => "hash-" + s,
        )
      ).status;
    assert.equal(await upload("f"), 403);
    assert.equal(await upload(k, "download"), 403);
    assert.equal(await upload(k), 201);
    assert.equal(await upload(k), 409);
    await verify(1, 4000, 200);
    assert.equal(await upload(k), 403);
    assert.equal((await read(k)).refunded, 200);
    assert.equal(
      (await call("d", { start: nyLocalToUtcIso(day, "16:00") })).status,
      200,
    );
    await db
      .prepare("UPDATE e11_bookings SET hold_expires=0 WHERE status='hold'")
      .run();
    await verify(2);
    assert.equal((await read("d")).status, "review");
  } finally {
    global.fetch = real;
    await mf.dispose();
  }
});
