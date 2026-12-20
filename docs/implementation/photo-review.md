# Private portfolio review

Development only. No production schema, route, identity provider, R2 or public gallery changes. Apply cloudflare/inquiries.sql in isolated D1 with private MEDIA storage. Provision an active studio member and a separate photo_editors grant for an editor. Academy review or assignment permissions do not grant this role. Editors can inspect other active members’ requested previews across this studio. Never use a shared database across unrelated studios.

## Exercise the flow

1. In Account → Media, upload a JPEG or PNG and request review. Existing requested rows from before this increment need withdrawal and a fresh request.
2. As a different editor, open Account → Portfolio review. Load the queue and inspect the preview. The original stays private. Check the source and master independently with the owner, compare similar frames against existing work, and verify rights and consent. Record evidence references without pasting confidential information. Hold when anything is missing.
3. Score with whole numbers, without rounding. Scores are advisory with no minimum. Approval requires evidence, four explicit attestations and a proposed position in Gallery or Featured work. The server validates these declarations. It cannot verify their truth or detect perceptual similarity. Exact checksum and position conflicts block staging.
4. Stage separately. The staged filter lists proposed placements in order. Removing a staged placement requires fresh approval before restaging. Decisions are versioned with editor and timestamp. The owner can withdraw at any point. A fresh request starts without prior approvals.
5. No publishing endpoint exists in this pass. Public release requires independently validated derivatives, protected consent records, final placement checks, publication authorization and a release rollback path. Staging does not alter existing public assets.

Tests use disposable D1 and R2 with synthetic bytes. The mobile UI flow uses mocked transport. Provider integration and real-device testing remain open.
