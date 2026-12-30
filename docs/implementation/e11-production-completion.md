# E11 Production Completion — paid-reservation vertical slice

Status: development PR; do not merge or activate until focused checks pass and the owner approves the release. No actual payment was made. No production credential or binding belongs in Git.

## What is delivered

- Existing E11 linked-client hold + recorded acceptance of server-priced session, amount, schedule and owner-supplied terms.
- One immutable checkout intent per booking; stable Square idempotency key; durable slot lock before showing any payment URL.
- Square-hosted payment link, return page, independent status check, signed existing webhook path, exact merchant/location/order/payment/currency/amount verification and atomic booking confirmation.
- Confirmed bookings appear in the owner Schedule. Independent finance role is required for owner reconciliation/recovery/close; a client can manage only their own checkout. Booking status cannot bypass the pending payment lock.
- Refunds remain visible for review. No automatic refund, rescheduling, accounting certification or financial action follows a refund.
- A link with verified unpaid order cancellation releases the slot. Ambiguous or late payments require intervention rather than a second charge or erroneous confirmation.

## Release gates (in order)

1. Run focused E11 QA in GitHub Actions, and the existing complete release matrix before deploying. Check the desktop and mobile screenshots. Test the current main branch's previous site-wide regressions separately.
2. Create a disposable staging Worker/D1, private R2 and separate verified test principals. Apply `cloudflare/inquiries.sql` for a new DB, or the additive `cloudflare/e11-checkout.sql` to an existing test database. The separate migration can be safely rerun. Inspect schema and backup before any production migration. Code is compatible with an older schema in request-only mode; do not activate before migration.
3. Set the sandbox provider token, correct sandbox location and merchant, exact direct Worker webhook URL and signing secret, and approved **test** terms. Set `E11_BOOKING_RETURN_ORIGIN` to the approved HTTPS staging origin; adapt the isolated Worker origin allowlist to that origin. Enable `E11_SELF_SERVICE_HOLDS=true` and `E11_BOOKING_CHECKOUT=true` only in this environment. Run a full Square **sandbox** session, including cancellation before payment, replay, payment then refund, and check that both schedule and receipt reflect the facts. A mock is not proof of live provider behavior.
4. Owner supplies the actual cancellation, rescheduling, refund and balance-due terms in `E11_BOOKING_TERMS`; no invented terms or default nonrefundable deposit. Clear local sandbox references before any production operation.
5. Independently confirm the live USD Square merchant/location; install `SQUARE_PRODUCTION_TOKEN` and `SQUARE_WEBHOOK_KEY` as Worker secrets. Verify exact `SQUARE_WEBHOOK_URL`, subscription for payment.created/payment.updated/refund.created/refund.updated, and production account application authorization. Set `SQUARE_ENVIRONMENT=production`. Do not put live credentials in Vercel, the frontend, Git, logs, or test fixtures.
6. Owner explicitly approves production schema migration and Worker/frontend release. Back up and rehearse isolated recovery. Keep `E11_BOOKING_CHECKOUT` off until schema, provider, client authentication, and server status checks are confirmed; use the production return origin `https://www.intervised.com`. Keep the existing request-only route available.
7. Before broad public self-service, add verified guest onboarding (current pilot uses linked client accounts only), owner-approved booking policy, automatic reminder/confirmation delivery, scheduled cleanup of abandoned links (with provider-confirmed cancellation), and operator incident/late-payment review. Until then monitor the owner Schedule and close unpaid checkouts explicitly; an unresolved link deliberately stays capacity-blocking. Do not enable public promotion as fully self-service until these gates are satisfied.

## Incident handling

- A transport failure during link creation leaves the time protected. The same intent can be recovered within 15 minutes using the identical idempotency key. After that deadline, inspect the provider directly; never assume a new request with an old key is safe. A finance operator must verify the original order/link and decide the next step; there is no automatic stale-lock override.
- Open checkout can be closed only after Square cancels the order and an independent order read confirms no tenders. Payment wins if already completed. Uncertain state stays locked. Refund, multiple/ambiguous tender, or late-payment review must be acted on manually.
- Turning off new checkout does not cancel old links or disable verification for existing rows. Keep original provider environment/credentials accessible until outstanding checkouts are reconciled. Roll back only after reconciling outstanding rows and compatible schema; do not deploy older code that would ignore non-expiring payment locks.
- The dedicated checkout table holds provider facts and is distinct from manual ledger entries, which require finance authority. Do not count the same payment twice. A confirmed booking's remaining balance is not a paid balance and is still handled through existing commerce operations.
- All screenshots and automated transactions must be mocked or sandbox only.
