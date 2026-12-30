import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { createHash, createHmac } from "node:crypto";
import worker, { type Env } from "../cloudflare/worker.ts";
import { nyLocalToUtcIso } from "../src/e11.ts";

const origin = "https://www.intervised.com";
const webhookUrl = "https://example-worker.test/api/square";
const policy = "Test terms: booking, cancellation, rescheduling and refund conditions.";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

// SQLite in-memory implements the Worker D1 statement subset. No deployed database,
// credentials, Square link, financial transaction or external request is involved.
function localDatabase(sql: DatabaseSync): Env["DB"] {
  function prepare(query: string) {
    const statement = sql.prepare(query);
    type Value = string | number | null;
    const args: Value[] = [];
    const stmt = {
      bind(...values: Value[]) { args.push(...values); return stmt; },
      async first() { return statement.get(...args) ?? null; },
      all() { return { results: statement.all(...args) }; },
    };
    return stmt;
  }
  return { prepare, async batch(statements) {
    sql.exec("BEGIN IMMEDIATE");
    try {
      const results = statements.map(s => (s as ReturnType<typeof prepare>).all());
      sql.exec("COMMIT");
      return results;
    } catch (error) { sql.exec("ROLLBACK"); throw error; }
  } };
}

test("E11 checkout: scoped price/terms, lost response, stable link, verified payment, replay, refunds, cancellation and operator guard", async () => {
  const sql = new DatabaseSync(":memory:");
  sql.exec(readFileSync("cloudflare/inquiries.sql","utf8"));
  // The standalone additive migration is safe to reapply.
  sql.exec(readFileSync("cloudflare/e11-checkout.sql","utf8"));
  sql.exec(`
    INSERT INTO studio_members VALUES('owner',1),('owner-no-finance',1),('client-a',1),('client-b',1);
    INSERT INTO studio_owners VALUES('owner',1),('owner-no-finance',1);
    INSERT INTO finance_access VALUES('owner',1);
    INSERT INTO e11_clients(id,kind,display_name,principal,actor) VALUES
      ('client_a','person','Fixture A','client-a','owner'),('client_b','person','Fixture B','client-b','owner');
  `);
  const tokens = { a:"a".repeat(64), b:"b".repeat(64), owner:"c".repeat(64), nonfinance:"d".repeat(64) };
  for (const [name, token] of Object.entries(tokens)) {
    const principal = name === "owner" ? "owner" : name === "nonfinance" ? "owner-no-finance" : "client-" + name;
    sql.prepare("INSERT INTO member_sessions VALUES(?,?,unixepoch()+3600)").run(hash(token),principal);
  }
  const env: Env = {
    DB:localDatabase(sql), E11_SELF_SERVICE_HOLDS:"true", E11_BOOKING_CHECKOUT:"true",
    E11_BOOKING_TERMS:policy,SQUARE_ENVIRONMENT:"sandbox",SQUARE_SANDBOX_TOKEN:"fixture",
    SQUARE_MERCHANT:"merchant",SQUARE_LOCATION:"studio",SQUARE_WEBHOOK_KEY:"fixture-key",
    SQUARE_WEBHOOK_URL:webhookUrl,E11_BOOKING_RETURN_ORIGIN:"https://example-preview.test",
  };
  const call = (token: string, body: object) => worker.fetch(new Request(origin+"/api/session",{
    method:"POST",headers:{origin,"content-type":"application/json",cookie:"__Host-review="+token},body:JSON.stringify(body),
  }),env);
  const originalFetch = globalThis.fetch;
  const orders = new Map<string,{state:string;tenders:{payment_id:string}[];amount:number;link:string}>();
  const createdKeys = new Set<string>();
  let loseResponse = true;
  let mismatch = false;
  let refund = 0;
  const mockPayments = new Map<string,string>();
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    assert.equal(url.origin,"https://connect.squareupsandbox.com");
    const path = url.pathname;
    if (path === "/v2/locations/studio") return Response.json({location:{id:"studio",merchant_id:"merchant",status:"ACTIVE",currency:"USD",capabilities:["CREDIT_CARD_PROCESSING"]}});
    if (path === "/v2/online-checkout/payment-links" && init?.method === "POST") {
      const data = JSON.parse(String(init.body));
      const key = String(data.idempotency_key);
      const id = "order-"+key;
      assert.equal(data.quick_pay.location_id,"studio");
      assert.equal(data.quick_pay.price_money.currency,"USD");
      assert.equal(data.checkout_options.allow_tipping,false);
      assert.match(data.checkout_options.redirect_url,/^https:\/\/example-preview\.test\/booking\?checkout=bk_/);
      if (!orders.has(id)) {
        orders.set(id,{state:"OPEN",tenders:[],amount:data.quick_pay.price_money.amount,link:"link-"+id});
        createdKeys.add(key);
      } else assert.equal(orders.get(id)!.amount,data.quick_pay.price_money.amount);
      if (loseResponse) { loseResponse=false; throw Error("Simulated lost response after provider creation"); }
      return Response.json({payment_link:{id:"link-"+id,order_id:id,url:"https://sandbox.square.link/u/mock"}});
    }
    if (path.startsWith("/v2/orders/")) {
      const id = decodeURIComponent(path.slice("/v2/orders/".length));
      const order = orders.get(id)!;
      assert.ok(order);
      return Response.json({order:{id,location_id:"studio",state:order.state,tenders:order.tenders}});
    }
    if (path.startsWith("/v2/payments/")) {
      const id = decodeURIComponent(path.slice("/v2/payments/".length));
      const order = mockPayments.get(id)!;
      assert.ok(order);
      const amount = orders.get(order)!.amount;
      return Response.json({payment:{id,order_id:order,location_id:"studio",status:"COMPLETED",
        amount_money:{currency:"USD",amount:amount+(mismatch?1:0)},refunded_money:{currency:"USD",amount:refund}}});
    }
    if (path.startsWith("/v2/online-checkout/payment-links/") && init?.method==="DELETE") {
      const link=decodeURIComponent(path.slice("/v2/online-checkout/payment-links/".length));
      const orderId=link.slice("link-".length);
      assert.equal(orders.get(orderId)!.tenders.length,0);
      orders.get(orderId)!.state="CANCELED";
      return Response.json({id:link,cancelled_order_id:orderId});
    }
    assert.fail("Unexpected provider call "+path);
  };
  const day = new Date(Date.now()+5*86400000).toISOString().slice(0,10);
  const start = nyLocalToUtcIso(day,"10:00");
  const hold = (token:string,time=start) => call(token,{action:"e11ClientHold",serviceSlug:"recording-2h",startUtc:time});
  const create = (token:string,id:string,extra:Record<string,unknown>={}) => {
    const b=sql.prepare("SELECT start_utc,end_utc,version FROM e11_bookings WHERE id=?").get(id)!;
    return call(token,{
    action:"e11ClientStartCheckout",id,schedule:"deposit_50",totalCents:"8000",dueCents:"4000",terms:policy,startsAt:b.start_utc,endsAt:b.end_utc,bookingVersion:String(b.version),...extra,
  }); };
  const check = (token:string,id:string) => call(token,{action:"e11ClientCheckoutStatus",id});
  const close = (token:string,id:string) => call(token,{action:"e11ClientCancelCheckout",id});
  const status = (id:string) => sql.prepare("SELECT status,hold_expires FROM e11_bookings WHERE id=?").get(id);
  const notify = (id:string,order:string,kind="payment.updated",valid=true) => {
    const raw=JSON.stringify({event_id:"event-"+id+"-"+kind,merchant_id:"merchant",type:kind,
      data:{object:kind.startsWith("refund")?{refund:{payment_id:id,order_id:order}}:{payment:{id,order_id:order,status:"COMPLETED"}}}});
    const sig=createHmac("sha256",env.SQUARE_WEBHOOK_KEY!).update(webhookUrl+raw).digest("base64");
    return worker.fetch(new Request(webhookUrl,{method:"POST",headers:{"x-square-hmacsha256-signature":valid?sig:"A".repeat(43)+"="},body:raw}),env);
  };
  try {
    const h=await hold(tokens.a);
    assert.equal(h.status,200);
    const id=(await h.json()).booking.id;
    assert.equal((await create(tokens.b,id)).status,409);
    assert.equal((await create(tokens.a,id,{dueCents:"1"})).status,409);
    assert.equal((await create(tokens.a,id,{terms:"unreviewed"})).status,409);
    assert.equal((await create(tokens.a,id,{bookingVersion:"999"})).status,409);
    env.E11_BOOKING_CHECKOUT="false";
    assert.equal((await create(tokens.a,id)).status,503);
    env.E11_BOOKING_CHECKOUT="true";
    assert.equal((await create(tokens.a,id)).status,503); // network loss; intent remains
    assert.equal(status(id)!.hold_expires,null);
    assert.equal((await hold(tokens.b)).status,409);
    assert.equal((await call(tokens.a,{action:"e11ClientReleaseHold",id})).status,409);
    const version=sql.prepare("SELECT version FROM e11_bookings WHERE id=?").get(id)!.version;
    assert.equal((await call(tokens.owner,{action:"e11",operation:"bookingTransition",id,version,status:"cancelled"})).status,409);
    assert.equal((await call(tokens.nonfinance,{action:"e11",operation:"bookingCheckoutStatus",id})).status,403);
    const recovered=await create(tokens.a,id);
    assert.equal(recovered.status,200);
    assert.equal((await recovered.json()).checkout.state,"open");
    const orderId="order-e11-"+id;
    assert.equal(orders.size,1);
    assert.equal(createdKeys.size,1);
    assert.equal((await create(tokens.a,id)).status,200);
    assert.equal((await check(tokens.b,id)).status,404);
    assert.equal((await check(tokens.a,id)).status,200);
    assert.equal(status(id)!.status,"hold");
    mockPayments.set("payment-1",orderId);
    orders.get(orderId)!.tenders=[{payment_id:"payment-1"}];
    orders.get(orderId)!.state="COMPLETED";
    assert.equal((await notify("payment-1",orderId,"payment.updated",false)).status,403);
    mismatch=true;
    assert.equal((await check(tokens.a,id)).status,503);
    assert.equal(status(id)!.status,"hold");
    mismatch=false;
    // Disabling new checkout does not stop reconciliation for existing paid links.
    env.E11_BOOKING_CHECKOUT="false";
    assert.equal((await notify("payment-1",orderId)).status,200);
    assert.equal((await notify("payment-1",orderId)).status,200);
    assert.equal(status(id)!.status,"confirmed");
    assert.equal((await (await check(tokens.a,id)).json()).checkout.state,"confirmed");
    assert.equal((await close(tokens.a,id)).status,200);
    assert.equal(status(id)!.status,"confirmed");
    refund=4000;
    assert.equal((await notify("payment-1",orderId,"refund.updated")).status,200);
    assert.equal((await (await check(tokens.a,id)).json()).checkout.refundedCents,4000);
    assert.equal(status(id)!.status,"confirmed"); // refund is review, not reschedule/cancel
    env.E11_BOOKING_CHECKOUT="true"; refund=0;
    const secondTime=nyLocalToUtcIso(day,"14:00");
    const h2=await hold(tokens.a,secondTime);
    assert.equal(h2.status,200);
    const id2=(await h2.json()).booking.id;
    assert.equal((await create(tokens.a,id2)).status,200);
    assert.equal((await hold(tokens.b,secondTime)).status,409);
    const cancelled=await close(tokens.a,id2);
    assert.equal(cancelled.status,200);
    assert.equal((await cancelled.json()).checkout.state,"cancelled");
    assert.equal(status(id2)!.status,"cancelled");
    assert.equal((await hold(tokens.b,secondTime)).status,200);
  } finally { globalThis.fetch=originalFetch; sql.close(); }
});
