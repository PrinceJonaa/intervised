import { test, expect } from "@playwright/test";
import { INITIAL_E11_CATALOG } from "../src/e11";

const slot = {
  startUtc: new Date(Date.now() + 3 * 86400000).toISOString(),
  endUtc: new Date(Date.now() + 3 * 86400000 + 120 * 60000).toISOString(),
  labelNy: "Next studio opening",
  available: true,
};

async function mockBooking(page: import("@playwright/test").Page) {
  await page.route("**/api/catalog", (route) =>
    route.fulfill({ status: 200, contentType: "application/json",
      body: JSON.stringify({ items: INITIAL_E11_CATALOG }) }));
  await page.route("**/api/availability?**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json",
      body: JSON.stringify({ slots: [slot, { ...slot, startUtc: new Date(Date.now() + 6 * 86400000).toISOString(), available: false }] }) }));
}

for (const width of [320, 390, 1440]) {
  test("CED booking preserves details and selection at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await mockBooking(page);
    const requests: Record<string, unknown>[] = [];
    await page.route("**/api/intake", async (route) => {
      requests.push(route.request().postDataJSON());
      await route.fulfill({ status: 200, contentType: "application/json",
        body: JSON.stringify({ receipt: "IV-123456789ABC" }) });
    });

    await page.goto("/booking");
    await expect(page.getByRole("heading", { name: /Make room for your sound/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Recording session \(2 hours\)/ })).toHaveAttribute("aria-pressed", "true");
    await page.screenshot({ path: `test-results/ced-booking-${width}-01-service.png`, fullPage: true });
    await page.getByRole("button", { name: "Find a time" }).click();
    await expect(page.getByRole("heading", { name: "Your next session starts here." })).toBeVisible();
    await page.screenshot({ path: `test-results/ced-booking-${width}-02-times.png`, fullPage: true });
    await page.locator(".ced-booking-times button:not([disabled])").first().click();
    await page.getByRole("button", { name: "Continue with this time" }).click();
    await page.getByLabel("Your name").fill("Example Client");
    await page.getByLabel("Email address").fill("example@example.com");
    await page.getByLabel(/What are you working on/).fill("One demo vocal.");
    await page.screenshot({ path: `test-results/ced-booking-${width}-03-details.png`, fullPage: true });
    await page.getByRole("button", { name: "Change date or time" }).click();
    await expect(page.locator(".ced-booking-times button[aria-pressed=true]")).toHaveCount(1);
    await page.getByRole("button", { name: "Continue with this time" }).click();
    await expect(page.getByLabel("Your name")).toHaveValue("Example Client");
    await expect(page.getByLabel("Email address")).toHaveValue("example@example.com");
    await expect(page.getByText("No charge is taken on this page.")).toBeVisible();
    await page.getByRole("button", { name: "Send booking request" }).click();
    await expect(page.getByRole("heading", { name: "Your request is in." })).toBeVisible();
    await expect(page.getByText("IV-123456789ABC")).toBeVisible();
    await page.screenshot({ path: `test-results/ced-booking-${width}-04-receipt.png`, fullPage: true });
    expect(requests[0]?.details).toContain("not a confirmed appointment");
    expect(requests[0]?.details).toContain("50% deposit");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  });
}

test("CED booking reports a stale slot without losing contact information", async ({ page }) => {
  await page.route("**/api/catalog", (route) =>
    route.fulfill({ status: 200, json: { items: INITIAL_E11_CATALOG } }));
  let checks = 0;
  await page.route("**/api/availability?**", (route) => {
    if (new URL(route.request().url()).searchParams.get("date") === new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York"}).format(new Date(slot.startUtc))) checks += 1;
    return route.fulfill({ status: 200, json: { slots: [{ ...slot, available: checks === 1 }] } });
  });
  await page.goto("/booking");
  await page.getByRole("button", { name: "Find a time" }).click();
  await page.locator(".ced-booking-times button:not([disabled])").first().click();
  await page.getByRole("button", { name: "Continue with this time" }).click();
  await page.getByLabel("Your name").fill("Example Client");
  await page.getByLabel("Email address").fill("example@example.com");
  await page.getByRole("button", { name: "Send booking request" }).click();
  await expect(page.getByText(/That opening is no longer available/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your next session starts here." })).toBeVisible();
  await expect(page.locator(".ced-booking-times button[aria-pressed=true]")).toHaveCount(0);
  await page.getByRole("button", { name: "Change session" }).click();
  await page.getByRole("button", { name: /Recording session \(1 hour\)/ }).click();
  await page.getByRole("button", { name: "Find a time" }).click();
  await expect(page.getByRole("heading", { name: "Your next session starts here." })).toBeVisible();
});

test("Recording service shows rates and skips session selection", async ({page}) => {
  await mockBooking(page);
  await page.goto("/services/recording-session");
  await expect(page.locator(".detail")).toContainText("$80.00 estimated total · $40.00 deposit");
  await page.getByRole("link", {name:"Choose a time"}).click();
  await expect(page.getByLabel("Choose a date")).toHaveValue(new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York"}).format(new Date(slot.startUtc)));
  await expect(page.locator(".ced-booking-summary")).toContainText("Recording session (2 hours)");
});

test("Package time is rechecked before full payment review and linked hold preview", async ({page}) => {
  await mockBooking(page);
  const actions: string[] = [];
  const expires = Math.floor(Date.now()/1000) + 900;
  await page.route("**/api/session", route => {
    const {action} = route.request().postDataJSON();
    actions.push(action);
    return route.fulfill({json: action === "e11ClientHoldStatus" ? {enabled:true} :
      action === "e11ClientHold" ? {booking:{id:"bk_demo",hold_expires:expires},startUtc:slot.startUtc,endUtc:slot.endUtc} :
      {bookingId:"bk_demo",totalCents:8000,dueCents:8000,holdExpires:expires}});
  });
  await page.route("**/api/intake", route => {
    const data = route.request().postDataJSON();
    expect(data.slug).toBe("recording-session");
    expect(data.schedule).toContain("120 min");
    expect(data.details).toContain("bk_demo");
    return route.fulfill({json:{receipt:"IV-123456789ABC"}});
  });
  await page.goto("/packages");
  await page.getByLabel(/100% full payment/).check();
  await page.getByRole("button",{name:slot.labelNy}).first().click();
  await page.getByRole("link",{name:"Review selected session"}).click();
  await expect(page.getByLabel(/Full payment estimate/)).toBeChecked();
  await page.getByRole("button",{name:/Hold this time/}).click();
  await expect(page.getByText(/Held until/)).toBeVisible();
  await page.getByLabel("Your name").fill("Test Client");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByRole("button",{name:"Send booking request"}).click();
  await expect(page.getByText("IV-123456789ABC")).toBeVisible();
  expect(actions).toContain("e11ClientCheckoutPreview");
  await page.goto("/booking");
  await expect(page.getByRole("button",{name:/Book again/})).toBeVisible();
});

test("Unavailable deep link never silently substitutes another session", async ({page}) => {
  await page.route("**/api/catalog", route => route.fulfill({json:{items:INITIAL_E11_CATALOG.filter(i => i.slug !== "recording-2h")}}));
  await page.goto("/booking?session=recording-2h");
  await expect(page.getByText(/This session is unavailable/)).toBeVisible();
  await expect(page.getByRole("button",{name:"Find a time"})).toBeDisabled();
});

test("Home and desktop services menu expose direct routes", async ({page}) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto("/");
  await expect(page.getByRole("link",{name:"Book a recording session",exact:true})).toHaveAttribute("href","/booking");
  await page.getByRole("button",{name:"Service divisions"}).click();
  await page.locator("#division-popup").getByRole("link",{name:"All services"}).click();
  await expect(page).toHaveURL(/\/services$/);
});

test("Guest uses real local availability and receives a D1 recording reference", async ({page}) => {
  await page.setViewportSize({width:353,height:800});
  await page.goto("/booking?session=recording-1h");
  await page.locator(".ced-booking-times button:enabled").first().click();
  await page.getByRole("button",{name:"Continue with this time"}).click();
  await expect(page.getByRole("button",{name:/Hold this time/})).toHaveCount(0);
  await page.getByLabel("Your name").fill("Local Test");
  await page.getByLabel("Email address").fill("local@example.test");
  await page.getByRole("button",{name:"Send booking request"}).click();
  await expect(page.getByText(/IV-[A-F0-9]{12}/)).toBeVisible();
});

for (const width of [390,1440]) {
  test("E11 paid checkout review, pending and independently verified confirmation at "+width, async ({page}) => {
    await page.setViewportSize({width,height:844});
    await page.emulateMedia({reducedMotion:"reduce"});
    await mockBooking(page);
    const id="bk_0123456789abcdef";
    const terms="Fixture terms: cancellation, deposit, refund and rescheduling policy.";
    const expires=Math.floor(Date.now()/1000)+900;
    const pending={id,state:"open",bookingStatus:"hold",service:"Recording session (2 hours)",
      startsAt:slot.startUtc,endsAt:slot.endUtc,schedule:"deposit_50",totalCents:8000,dueCents:4000,balanceCents:4000,
      refundedCents:0,checkoutUrl:"https://sandbox.square.link/u/fixture"};
    let confirmed=false;
    let starts=0;
    let intakes=0;
    await page.route("**/api/intake", route => { intakes++; return route.fulfill({status:500}); });
    await page.route("**/api/session", async route => {
      const data=route.request().postDataJSON();
      if(data.action==="e11ClientHoldStatus") return route.fulfill({json:{enabled:true,checkoutEnabled:true,booking:null}});
      if(data.action==="e11ClientHold") return route.fulfill({json:{booking:{id,hold_expires:expires},startUtc:slot.startUtc,endUtc:slot.endUtc}});
      if(data.action==="e11ClientCheckoutPreview") return route.fulfill({json:{bookingId:id,totalCents:8000,dueCents:4000,
        startsAt:slot.startUtc,endsAt:slot.endUtc,bookingVersion:1,holdExpires:expires,checkoutEnabled:true,terms}});
      if(data.action==="e11ClientStartCheckout"){
        starts++;
        expect(data.terms).toBe(terms);
        expect(data.dueCents).toBe("4000");
        return route.fulfill({json:{checkout:pending}});
      }
      if(data.action==="e11ClientCheckoutStatus") return route.fulfill({json:{checkout:confirmed?
        {...pending,state:"confirmed",bookingStatus:"confirmed",checkoutUrl:null}:pending}});
      return route.fulfill({status:403,json:{}});
    });
    await page.goto("/booking");
    await page.getByRole("button",{name:"Find a time"}).click();
    await page.locator(".ced-booking-times button:not([disabled])").first().click();
    await page.getByRole("button",{name:"Continue with this time"}).click();
    await page.getByRole("button",{name:"Hold this time for 15 minutes"}).click();
    await expect(page.getByText(terms)).toBeVisible();
    const pay=page.getByRole("button",{name:"Reserve and continue to payment"});
    await expect(pay).toBeDisabled();
    await page.screenshot({path:`test-results/e11-paid-${width}-01-reviewed-terms.png`,fullPage:true});
    await page.getByRole("checkbox",{name:"I accept these terms and the listed charge."}).check();
    await pay.click();
    await expect(page.getByRole("heading",{name:"Your reservation"})).toBeVisible();
    await expect(page.getByRole("link",{name:"Continue to secure Square payment"})).toHaveAttribute("href",pending.checkoutUrl);
    await expect(page.getByText(/not confirmed until Square verifies payment/)).toBeVisible();
    await page.screenshot({path:`test-results/e11-paid-${width}-02-payment-pending.png`,fullPage:true});
    await page.goto("/booking?checkout="+id);
    await expect(page.getByRole("link",{name:"Continue to secure Square payment"})).toBeVisible();
    confirmed=true;
    await page.getByRole("button",{name:"Check payment status"}).click();
    await expect(page.getByRole("heading",{name:"Your session is confirmed."})).toBeVisible();
    await expect(page.getByRole("link",{name:"Continue to secure Square payment"})).toHaveCount(0);
    await page.screenshot({path:`test-results/e11-paid-${width}-03-confirmed.png`,fullPage:true});
    expect(starts).toBe(1);
    expect(intakes).toBe(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
  });
}
