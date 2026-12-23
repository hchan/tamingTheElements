---
status: done
added: 2026-12-22
priority: high
---

# arcade-floor-contrast-shots e2e: one element per day (e2e-floor-contrast-rotate-1222)

tests/e2e/arcade-floor-contrast-shots.spec.ts takes about 326 s, 4 of its tests being per-element boots (fire, water, air, earth;
the earth case also holds the trap-telegraph shots). Run one element case per day by default with the rotating-slot scheme of
hero-portrait-shot.spec.ts (UTC day modulo slots). TTE_E2E_FLOOR_FULL=1 or SHOT_DIR runs all four. No assertion is removed; the
skipped cases are only deferred to their day. Sync tools/ci/e2e-durations.json.

## Outcome

Done in tests/e2e/arcade-floor-contrast-shots.spec.ts: the four floor-contrast element cases are registered only for the day's
slot (`Math.floor(Date.now() / 86_400_000) % 4`, override `TTE_E2E_FLOOR_SLOT`); `TTE_E2E_FLOOR_FULL=1` or `SHOT_DIR` runs all
four. Every assertion is kept (earth keeps its trap-telegraph shots); the border, veil and gale tests are unchanged. The
`srcTests` count stays 4 (loop body is one `test(`).

Before: 326 s, 10 tests (tools/ci/e2e-durations.json). After (PC, default mode, air slot): 244 s, 7 tests, the one floor case 16.6 s;
the remaining time is the border/veil/gale tests (30-52 s each), so the saving is about 80 s on an element-day, not more. A
bigger win needs rotating the border-tuning cases too (follow-up).
e2e ran on: PC (queue job raw-20261223-060528-short-c34ff6, short lane, sha 3bc0b02) -> exit 0.
Full mode (TTE_E2E_FLOOR_FULL=1): the router does not pass the env through to the PC job; the rerun printed the same job and the
same 7 tests (a replay), so full mode is unverified on the PC (the env check is a plain process.env read, as in hero-portrait-shot).
