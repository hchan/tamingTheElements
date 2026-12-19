---
status: done
added: 2026-12-17
priority: low
---

# MULTIPLAYER-DESIGN and WEBRTC-PLAN status markers drift

Open question 11 of `docs/MULTIPLAYER-DESIGN.md` still said the HASH, RESULT and DESYNC senders were harness-only, but the quick match screen calls them through `src/game/net/ws/match-report.ts`. `docs/WEBRTC-PLAN.md`'s audit table named removed files without saying so.

## Brief
- files: `docs/MULTIPLAYER-DESIGN.md`, `docs/WEBRTC-PLAN.md`, `tests/repo/multiplayer-docs-status.test.ts`
- goal: fix the stale markers and pin them with a repo test
- test: `tests/repo/multiplayer-docs-status.test.ts`
- acceptance: the test passes and fails on a deliberate drift
