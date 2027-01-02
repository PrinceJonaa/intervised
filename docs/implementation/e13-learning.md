# Academy progress and Under the Hood

## Entry points

- /academy?view=learning opens My Learning.
- /academy?lesson=api shares the lesson ID with /services/api-integration.
- /academy?view=hood lists the public introductions. Signed-in learners open /academy?episode=square, /academy?episode=booking and /academy?episode=memory.
- /academy?track=Systems opens one of six practice tracks. The section parameter is zero-based.

## Release order

1. Verify backups and record the current Worker version and database restore point. For an existing E12 database apply cloudflare/e13.sql, cloudflare/e13f.sql and cloudflare/e13g.sql in order. All three are additive and idempotent. New isolated fixtures use cloudflare/inquiries.sql.
2. Run npm ci, npm run worker:build, npm run build, then npx playwright test tests/labs.spec.ts tests/learning.spec.ts tests/study.spec.ts tests/academy.spec.ts tests/discovery.spec.ts tests/store.spec.ts tests/directory.spec.ts tests/journey.spec.ts. The learning suite uses temporary D1 databases, simulated users and an isolated identity provider.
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

## Wave G · Instructor publishing

Open /academy?view=classes. The desk link requires an active studio session plus a separate instructor grant. Profile sign-in alone never confers instructor access. A learner can copy their enrollment code here. It is an opaque identifier, not a login credential.

| Selection | Who can open the lesson |
| --- | --- |
| Save private draft | Author only, through revision history |
| Public | Anyone |
| Profile | Signed-in learners and active studio members |
| Enrolled | Members of this instructor's roster |
| Assigned | Only the specified learner codes, up to 50 |
| Instructor | Active, explicitly granted instructors |

The author can open their own published work. A private draft leaves the previous publication live. Publishing replaces that release, including its audience. Withdrawal stops new reads, including via bookmarked links. Previously viewed text and public media cannot be recalled. Removing a roster member affects enrolled releases only. Use a new publication or withdrawal to change direct assignments.

Teach one concrete outcome per lesson. Start with a familiar problem, show what changes and end with a second situation. For example, simulate a repeated order in Database records. Then ask how a calendar could handle two identical booking notifications. Explain why matching a stable booking ID matters. Keep simulations clearly labeled. Responses are temporary, and learners can explicitly save their own notes. Questions and assignments support self-checks and criteria. They do not transmit answers or confer qualifications.

Use existing same-origin public media files with descriptions or transcripts. Check playback, captions, ownership and alt text before publication. Never reference confidential material. Reference links require HTTPS. Diagrams take two to six short labels separated by a vertical bar. The Under the Hood block links to a separately protected episode. Save drafts frequently. Reloading loses unsaved edits. Each publication has independent progress. A stale bookmark opens an edition notice instead of silently pointing at a different section.

### E13.29 · Usability, teaching and commerce checks

Automated coverage uses isolated accounts, D1 and simulated checkout. Run the Academy, directory, journey, discovery, labs, learning, store and study browser suites. The mobile instructor case publishes a simulation and a transfer question, checks draft privacy, bookmarks the question and revisits it across editions. Audience tests exercise direct requests as well as lists.

For a moderated test, start from Home on a phone. Ask a first-time visitor to find someone to connect a music release to their site. Avoid naming the menu or API. Record their first tap, wrong turns, assistance and time to find a price. Then ask them to explain the connection without the page and apply the idea to a booking calendar. Record their actual answers separately from navigation success. An independent explanation should identify the request, the responding tool and what changes on screen. Ask them to open checkout, state the selected service and price and stop before payment. Repeat with a buyer who skips learning. A required lesson, unexpected login, lost brief, wrong amount or unapproved payment blocks release. Do not infer human comprehension or conversion from browser automation.

### E13.30 · Release and rollback

Before rollout compare the live D1 schema to the three migrations. Verify the expected Worker binding and trusted origins. Apply grants only to confirmed staff principals through a database administrator. Bind the verified principal as the parameter in the following statement.

```sql
INSERT OR IGNORE INTO academy_instructors(principal)
SELECT principal FROM studio_members WHERE principal = ? AND active = 1;
```

On a trusted staging origin, verify one instructor and two learners. Publish a private draft, verify denial from both learner sessions, then assign it to one code and repeat. Copy the URL to an anonymous browser and check denial. Publish a public sample and confirm anonymous access. Withdraw and reload. Confirm a revoked instructor cannot read drafts or publish. Deleting an instructor grant also clears that instructor's roster and hides their releases. Review prior releases before restoring a grant.

After deployment check that anonymous classList succeeds without instructor rights, classDesk is denied, protected episodes still require sign-in and the service price and checkout brief remain intact. Monitor errors and sync failures. If checks fail, restore the previous frontend and matching Worker. Retain additive tables. Preserve progress snapshots because older clients cannot interpret new edition keys.
