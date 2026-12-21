# Intervised v1 engineering archive · 2026-12-21

This reference branch retains 54 historical branch tips as Git parents. branches.json maps each name to its exact commit and changed paths. The first parent is the existing v1 archive. Keep this history separate from v2. Do not deploy or run legacy code. Historical commits may contain obsolete credentials.

Inspect with git show <sha> or recover a branch locally with git branch recovered/<name> <sha>.

## Reuse guide

- Sentinel and Copilot: isolate server credentials, avoid executing user-provided code, test the browser security policy. V2 has no legacy tool executor.
- Palette: keep visible form labels, announce asynchronous status changes, preserve keyboard dismissal and focus return. Use the native v2 dialog and request form.
- Streaming, rendering and analytics: retain for reference. Reassess dependency and privacy implications before adapting any implementation.
