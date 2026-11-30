---
status: done
added: 2026-11-30
size: S
---

# pc:gate status: STALE and fresh submit

Goal: pc:gate status shows a pending or failed sha that is no longer main HEAD without saying so.
Files: the pc:gate tool in tools/ci/ (non-sim) and its test.
Print STALE when the pending or failed sha is not main HEAD, and offer (or with a flag perform) a fresh submit for main HEAD.
Test: unit test with a stubbed status and main sha: a differing sha prints STALE, an equal one does not; fails before.
Acceptance: STALE appears only for a differing sha and the fresh submit path is covered.
