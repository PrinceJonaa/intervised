import test from "node:test";
import assert from "node:assert/strict";
import { transition } from "../cloudflare/commercial.ts";
import type { Env } from "../cloudflare/worker.ts";
import { totals } from "../src/commercial.ts";
test("Square checkout, partial payment, duplicate verification and refund", async () => {
  const env = { SQUARE_LOCATION: "studio" } as Env;
  let refund = 0,
    amount = 5050;
  const api = async (_env: Env, path: string) =>
    path.includes("payment-links")
      ? { payment_link: { order_id: "order", url: "https://example.com" } }
      : {
          payment: {
            id: "payment",
            order_id: "order",
            location_id: "studio",
            status: "COMPLETED",
            amount_money: { amount, currency: "USD" },
            refunded_money: { amount: refund, currency: "USD" },
          },
        };
  let d = await transition(
    undefined,
    {
      step: "quote",
      receipt: "demo",
      scope: "Studio",
      terms: "Cancellation terms",
      total: "100.50",
      deposit: "50.50",
    },
    env,
  );
  const run = (step: string, extra: Record<string, string> = {}) =>
    transition(
      d,
      { step, number: "demo-1", payment: "payment", ...extra },
      env,
      api,
    );
  d = await run("accept", { acceptance: "Signed" });
  d = await run("invoice", { amount: "50.50", due: "2027-01-02" });
  await assert.rejects(run("book"), /deposit/);
  d = await run("checkout");
  amount = 1;
  await assert.rejects(run("verify"), /match/);
  amount = 5050;
  d = await run("verify");
  assert.equal(await run("verify"), d);
  assert.equal(totals(d).net, 5050);
  d = await run("book", {
    project: "example",
    start: "2027-01-01T08:00Z",
    end: "2027-01-01T09:00Z",
  });
  d = await run("invoice", { amount: "50", due: "2027-01-03" });
  assert.equal(totals(d).outstanding, 5000);
  refund = 1050;
  d = await run("verify");
  assert.equal(totals(d).net, 4000);
  assert.equal(d.delivery, undefined);
});
