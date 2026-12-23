---
status: done
priority: high
class: e2e-trim
added: 2026-12-23
---
# e2e: fewer page boots in picker-bar, a11y-features, arena-smoke

picker-bar (7 boots, 7 tests), a11y-features (6 boots, 10 tests), arena-smoke (5 boots, 2 tests). Each boot is about 2 s on the PC. Share a page
(beforeAll/afterAll), reset state between tests, keep every assertion. arena-smoke stays untouched if sharing would weaken its cold-boot proof.

## Outcome

No spec change kept; nothing to merge but this note. Router job ids and per-spec test-time sums (sum of per-test durations, boots excluded from per-test timings):
- before: job 20261223-093751-short-cb5440 (sha dbe3539): 25 passed, job 44 s. picker-bar 7.4 s, a11y-features 22.6 s, arena-smoke 7.2 s.
- picker-bar on one shared page (reset by #main then picker hash, viewport resize + 2 frames): job 20261223-094345-short-d7eb5a red first (13 failed: #arcade and #tour are aliases of #versus/#play, so goToHash waited on the wrong route), fixed to wait for #arcadePick/#tourPick; job 20261223-100108-short-e564a7: 25 passed, job 50 s, picker-bar 6.8 s. The 13 per-test boots were already cheap (0.3-0.8 s each) so the shared page saved under 1 s and the job was not faster: reverted, picker-bar left as on main.
- a11y-features left alone: every test seeds a different save or browser context (reducedMotion, contrast, gamepad init script, fixtures v0-ch2/v0-ch3) and seedViaGameMaster is itself a goto, so a shared page would need IndexedDB resets and saves almost no boots.
- arena-smoke left alone: its fresh boots are the proof (same seed, fresh arena gives the same hash), and forceNoWebgl needs its own boot.
