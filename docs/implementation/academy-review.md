# Private Academy review, development only

Open /account?reviews and load the queue. The screen is a client of the Worker. It never embeds submitted evidence in static HTML. It shows the latest decision and notes. Earlier versions remain in review_events. A decision is a private observation about the submitted sample. No email, badge, portfolio write, or permission grant is triggered.

The existing contact intake stores a text heading. The queue selects contact messages beginning with the Academy review heading, so treat all submissions as unverified and potentially mislabeled. Samples are displayed as text. There is no automated fetching. Before broader use, replace the heading filter with structured intake and attach separately verified contributor and evidence identities. The first 50 records prioritize pending reviews. Pagination and author resubmission tracking are outstanding.

## Integration boundary

No API rewrite or production database changes were applied. Use an isolated staging database with cloudflare/inquiries.sql. A trusted sign-in service must verify identity and MFA, issue an expiring random 32-byte lower-case hex session cookie (__Host-review, Secure, HttpOnly, SameSite=Strict, Path=/), store only its SHA-256 digest with principal and Unix expiry, and delete sessions on logout. Reviewer grants are separate, studio-wide and checked on every request. Keep the review endpoint on a trusted same-origin admin host and validate forwarding of cookies, origin and no-store responses before enabling it. Never point a branch preview at live submissions.

Tests use temporary D1 and a synthetic browser response for authorized UI interactions. No login provider, provisioning UI, production session or remote migration is included.
