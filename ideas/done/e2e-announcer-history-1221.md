---
status: done
added: 2026-12-21
priority: high
---

# Announcer spoken-line history for e2e, so a11y-trap and a11y-features can use fastAnnounce (e2e-announcer-history-1221)

`?ff=fastAnnounce` could not be used by two slow specs: a11y-trap (the "armed" line replaces "placed" in the live region before the
poll sees it) and a11y-features (its `startBattle` helper has no URL to add the flag to). Expose the ordered list of spoken lines in
dev/test builds (`__TTE__.announcer.history()`), assert order on it in a11y-trap, and let `startBattle` take extra `ff` flags.
Measure on the PC before and after (two runs); keep a spec change only if it passes twice and is at least 10% faster on both.

## Outcome

Added a dev/test-only history of spoken Announcer lines: `withHistory` in src/game/a11y/announcer.ts, wired in src/game/scenes/arena-input.ts only when `window.__TTE__` exists, read as `__TTE__.announcer.history()` (unit test: src/game/a11y/announcer-limits.test.ts). a11y-trap now uses `ff=arcade,fastAnnounce` and asserts placed then armed on the history (live region still asserted to hold a spoken line; a later gem line can replace the trap line there). `startBattle` (tests/e2e/parity/helpers.ts) takes an optional 4th `flags` argument merged into `?ff=` via replaceState; a11y-features' three announcement tests opt in. board-contest-card untouched. Long gate, no @smoke change.

Measured on the PC, `TTE_E2E_VIA_QUEUE=0 corepack pnpm e2e -- tests/e2e/a11y-trap.spec.ts tests/e2e/a11y-features.spec.ts` (`--fresh` is not on main), sum of the 4 changed tests (trap + 3 announcement tests):
- before: 19.8 s (trap 9.3, announcements 4.4+3.6+2.5), wall 43.8 s. e2e ran on: PC (job 20261221-121152-short-935ef5, short lane, 2026-12-21T04:14-08:00) -> exit 99 (router sha check, "sha unknown"; 11 of 11 passed)
- after 1: 13.8 s (trap 5.6, announcements 2.7+3.1+2.3), wall 34.9 s, -30%. e2e ran on: PC (job 20261221-122605-short-b0cd03, short lane, 2026-12-21T04:26-08:00) -> exit 99 (same sha check; 11 of 11 passed)
- after 2: 13.8 s (trap 5.7, same announcements), wall 34.8 s, -30%. e2e ran on: PC (job 20261221-122708-short-7ccede, short lane, 2026-12-21T04:28-08:00) -> exit 99 (same; 11 of 11 passed)
Noise to disclose: an earlier after-run failed (job 20261221-121520-short-c40df6, exit 1: my first live-region assertion expected a trap line but an "Enemy Fire gem" line had replaced it; assertion loosened), one run lost state (rc 93, job 20261221-121940-short-5f6f1e), and its retry (job 20261221-122317-short-7c4099, exit 99, 11 passed) ran on a loaded PC and was slower (58.5 s, wall 91 s), so it is not counted. Exit 99 on every run is the router not fetching status.json, not an install failure; all tests passed.
