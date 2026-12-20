# Studio command center

Development entry point is /account. After a verified session, an active studio_owners grant opens the owner interface. The public site includes no owner records. The dashboard is loaded on demand. Sign out ends the studio session.

## Owner workflow

- Overview shows counts from the most recent load. Refresh after changing queues. Media and Academy controls require separate editor and reviewer grants.
- Inbox lists inquiry summaries. Open a record to fetch contact information and message details. Changing a status does not send a response. Academy requests use the existing text heading convention and are excluded. Replace that convention with a structured submission type before launch.
- People lists provisioned members by identity principal. Add a unique display label to assign work. Removing someone from your team removes your assignment access, preserving their membership and historical work.
- Projects creates one lead assignment per project with scope and delivery phase. The member sees the project and phase. Delivered records are status updates only. Files are not automatically delivered. Archived projects remain in the directory.
- Assignments tracks independent tasks. No automatic link between a task, a project or an Academy submission is inferred.
- Media opens personal uploads and, if separately authorized, the editorial queue. Scores remain advisory. Originals stay private.
- Activity shows the last 50 owner project, team and inquiry changes. Assignment, photo and Academy review histories remain in their respective tables. Writes use version checks and transactional audit inserts.
- Catalog, Lab and Systems open their existing public destinations. Finance, payment processing, receipts, service monitoring and public release management have no new integrations in this change.

## Isolation and setup

Single-studio scope. Do not share a database across unrelated studios. Apply cloudflare/inquiries.sql only to isolated development D1, bind the trusted MFA service described in academy-review.md and use a dedicated same-origin host. Provision studio_members and studio_owners for a verified stable principal out of band. No self-service elevation route exists. Remove the owner grant and invalidate sessions to revoke owner access. Separate manager, editor and reviewer grants are independent and should be reviewed during offboarding. Do not connect previews to production.

The local owner-flow browser test uses the compiled Worker, disposable D1 and two synthetic sessions. It exercises team access, project creation, task assignment and handoff. The responsive layout tests stub the API. No production credentials are required. No production identity provider, deployment rewrite or remote migration was configured.
