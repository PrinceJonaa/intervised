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

test("live Square requires explicit checkout, a matching merchant and verified payment", async () => {
  const env = {SQUARE_ENVIRONMENT:"production", SQUARE_LOCATION:"studio", SQUARE_MERCHANT:"merchant",
    SQUARE_PRODUCTION_TOKEN:"fixture", SQUARE_SANDBOX_TOKEN:"sandbox-fixture"} as Env;
  let merchant = "wrong";
  let location = "wrong";
  const api = async (_env:Env, path:string, body?:object) => {
    if (path === "locations/studio") return {location:{id:"studio",merchant_id:merchant,status:"ACTIVE",currency:"USD",capabilities:["CREDIT_CARD_PROCESSING"]}};
    if (path === "online-checkout/payment-links") {
      assert.deepEqual(body, {idempotency_key:"demo-1-4000", quick_pay:{name:"Intervised demo-1",price_money:{currency:"USD",amount:4000},location_id:"studio"}});
      return {payment_link:{id:"link",url:"https://square.link/u/example",order_id:"order"}};
    }
    if (path === "orders/order") return {order:{id:"order",location_id:"studio",tenders:[{payment_id:"p"}]}};
    assert.equal(path,"payments/p");
    return {payment:{id:"p",order_id:"order",location_id:location,status:"COMPLETED",amount_money:{currency:"USD",amount:4000}}};
  };
  let d = await transition(undefined,{step:"quote",receipt:"demo",scope:"Studio",terms:"Written terms",total:"80",deposit:"40"},env);
  d = await transition(d,{step:"accept",acceptance:"Client approved"},env);
  d = await transition(d,{step:"invoice",amount:"40",due:"2027-01-01"},env);
  const run = (step:string) => transition(d,{step,number:"demo-1"},env,api);
  await assert.rejects(run("checkout"), /environment/);
  await assert.rejects(run("liveCheckout"), /merchant/);
  merchant="merchant";
  d=await run("liveCheckout");
  assert.equal(d.bills[0].environment,"production");
  await assert.rejects(run("liveCheckout"),/already/);
  await assert.rejects(run("refreshPayment"),/does not match/);
  location="studio";
  d=await run("refreshPayment");
  assert.equal(d.bills[0].payment,"p");
  assert.equal(await run("refreshPayment"),d);
  env.SQUARE_PRODUCTION_TOKEN=undefined;
  await assert.rejects(run("refreshPayment"),/another Square environment/);
});

test("production routes only to Square live with a matching bearer and no redirects", async t => {
  const env = {SQUARE_ENVIRONMENT:"production", SQUARE_LOCATION:"studio", SQUARE_MERCHANT:"merchant",
    SQUARE_PRODUCTION_TOKEN:"production-fixture", SQUARE_SANDBOX_TOKEN:"sandbox-fixture"} as Env;
  const paths: string[] = [];
  t.mock.method(globalThis, "fetch", async (url:string, init:RequestInit) => {
    assert.equal(new Headers(init.headers).get("authorization"),"Bearer production-fixture");
    assert.equal(init.redirect,"manual");
    paths.push(url);
    return Response.json(paths.length === 1 ? {location:{id:"studio",merchant_id:"merchant",status:"ACTIVE",currency:"USD",capabilities:["CREDIT_CARD_PROCESSING"]}} :
      {payment_link:{id:"link",url:"https://square.link/u/example",order_id:"order"}});
  });
  let d = await transition(undefined,{step:"quote",receipt:"demo",scope:"Studio",terms:"Written terms",total:"80",deposit:"40"},env);
  d = await transition(d,{step:"accept",acceptance:"Client approved"},env);
  d = await transition(d,{step:"invoice",amount:"40",due:"2027-01-01"},env);
  await transition(d,{step:"liveCheckout",number:"demo-1"},env);
  assert.deepEqual(paths,["https://connect.squareup.com/v2/locations/studio","https://connect.squareup.com/v2/online-checkout/payment-links"]);
});
