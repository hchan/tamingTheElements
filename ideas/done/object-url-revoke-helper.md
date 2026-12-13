---
status: done
sim: no
size: S
added: 2026-12-08
---
# object-url-revoke-helper

The create-object-URL, click anchor, revoke-after-delay code existed three times (settings-sections.ts, download.ts twice). Extract `downloadText` and `REVOKE_DELAY_MS` into `src/game/platform/object-url.ts`; all three sites call it.
