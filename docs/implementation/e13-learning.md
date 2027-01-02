# Academy progress and Under the Hood

## Entry points

- /academy?view=learning opens My Learning.
- /academy?lesson=api shares the lesson ID with /services/api-integration.
- /academy?view=hood lists the public introductions. Signed-in learners open /academy?episode=square, /academy?episode=booking and /academy?episode=memory.
- /academy?track=Systems opens one of six practice tracks. The section parameter is zero-based.

## Release order

1. Verify backups and record the current Worker version and database restore point. For an existing E12 database apply cloudflare/e13.sql followed by cloudflare/e13f.sql. Both are additive and idempotent. New isolated fixtures use cloudflare/inquiries.sql.
2. Run npm ci, npm run worker:build, npm run build, then npx playwright test tests/learning.spec.ts tests/study.spec.ts tests/academy.spec.ts tests/discovery.spec.ts tests/store.spec.ts tests/directory.spec.ts tests/journey.spec.ts. The learning suite uses temporary D1 databases, simulated users and an isolated identity provider.
3. On a trusted staging origin, verify AUTH_REF and AUTH_PUBLISHABLE match the frontend project, email registration and TOTP enrollment are available, and the intended email confirmation and recovery destinations are allowed. Keep origin checks exact. Default branch preview origins are outside the production allowlist.
4. Deploy .local/worker.mjs preserving all existing bindings and secrets. Verify guest load, rejection of unauthenticated episode requests and studio sign-in before releasing the matching frontend. No additional Vercel rewrite is needed. The learner path uses the existing same-origin /api/session route.
5. With a designated test account, verify email delivery, authenticator exchange, import, sign-out, expiry and resuming on a second device. Check for staff access denial using that learner. Restore the previous frontend and Worker versions if needed. Leave the additive tables in place to preserve history.

## Data boundaries

The Worker retrieves a verified Supabase identity using the existing MFA exchange. A learner cookie does not grant studio membership. A valid studio session can use the same library. Learning requests never accept a user ID as authority. Episode payloads are delivered only by the Worker. Simulations do not issue Square, calendar, studio or customer requests.

Guest records stay in the browser until explicitly imported or cleared. A signed-in device queues unsent changes locally by opaque profile scope, then clears the pending snapshot after successful sync. Only progress flags, position and timestamp are tracked. No order notes, free-text exercises or credentials belong in the history. Reading is explicitly marked. Practicing and viewing are separate. Section indexes are persistent within a lesson. Append new sections and migrate masks before reordering them.

A different device sees changes on load, focus, reconnect or manual refresh. Conflicting versions combine edits at section level. History pause applies to this browser. Reset replaces the chosen progress with empty marks and export downloads a JSON snapshot. A device must reconnect for queued changes to arrive.

## Waves E and F

Open /academy?view=labs for all seven public labs. Services open one experiment inline. Simulated states and diagrams illustrate tradeoffs. Audio tests use up to eight seconds of a local file through Web Audio. File data never enters the notebook. Artist proof remains separate.

The knowledge map at /academy?view=map has its own release acknowledgement mask. Append revisions in KnowledgeMap.tsx without changing existing positions. Migrate the mask before crossing 30 releases. Lab section order and lesson IDs must remain stable.

Authenticated learners explicitly save work at /academy?view=notebook. Progress resets leave notebook entries intact. The notebook holds up to 200 entries per profile and ten previous edits per entry. Export includes current entries without sharing tokens. Delete removes an entry with its history. Sharing a project creates a bearer link accessible by anyone who has it. Only title, description, evidence type and external URL are returned. Editing, revoking or deleting invalidates that link. Keep query strings out of analytics and logs for shared project routes. Evidence is self-reported. Never use reading marks as certification.

Before release, verify the Worker and D1 migration together on a trusted origin. Exercise a private save, a second profile, a signed-out link open, revocation and a second signed-out check. If reverting, revert the frontend first. Earlier Workers reject progress payloads containing new lab IDs. Preserve the tables and progress rows for recovery.
