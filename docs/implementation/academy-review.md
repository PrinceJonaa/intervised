# Private Academy review, development only

Open /account?reviews and load the queue. The screen is a client of the Worker. It never embeds submitted evidence in static HTML. It shows the latest decision and notes. Earlier versions remain in review_events. A decision is a private observation about the submitted sample. No email, badge, portfolio write, or permission grant is triggered.

The existing contact intake stores a text heading. The queue selects contact messages beginning with the Academy review heading, so treat all submissions as unverified and potentially mislabeled. Samples are displayed as text. There is no automated fetching. Before broader use, replace the heading filter with structured intake and attach separately verified contributor and evidence identities. The first 50 records prioritize pending reviews. Pagination and author resubmission tracking are outstanding.

## Integration boundary

No API rewrite or production database changes were applied. Use an isolated staging database with cloudflare/inquiries.sql. No public enrollment is enabled. Provision studio_members by stable identity principal, and grant academy_reviewers independently. Disable membership and delete sessions together on offboarding.

POST /api/session supports status, exchange and logout. Exchange requires a private IDENTITY service binding that validates an existing upstream session and MFA, returning a stable issuer-scoped principal, boolean mfa and integer expires (Unix seconds). No client-supplied identity or role is accepted. The Worker issues an opaque host-only cookie for at most 15 minutes, stores its digest in member_sessions and checks active membership and reviewer authority on every review. Logout ends the studio session only. Upstream sign-out is independent. Configure a dedicated same-origin staging host and trusted identity service before enabling either endpoint. Keep previews disconnected from production.

Tests use temporary D1 and a synthetic browser response for authorized UI interactions. No login provider, provisioning UI, production session or remote migration is included.
