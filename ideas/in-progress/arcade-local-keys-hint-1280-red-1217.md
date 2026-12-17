---
status: in-progress
added: 2026-12-17
priority: medium
sim: no
size: S
---

# arcade-local.spec.ts:210 key hint overlap red at 1280x720

The nightly run on 8ba063d failed `arcade-local.spec.ts:210` at both smallest-1280x720 and full-1280x720 ("the key hint covers no action bar and no HUD bar"); the previous nightly with results (ac4ad95) passed it; no idea or known-red entry existed.

Files: tests/e2e/arcade-local.spec.ts, src/game/app/arcade-keys-hint.ts, src/ui/styles/main/05-action-bar.css.

Plan: rerun on the PC (`pnpm e2e -- tests/e2e/arcade-local.spec.ts --repeat-each 3`); if red, find the overlapped rect and fix the layout without loosening the assertion; if green, record as a flake with the repeat evidence.

## Result

Before: PC run (sha fad28cc) 26 passed, 1 failed: `:210` full-1280x720, `toBeHidden()` on `#arcadeKeysHint` got visible (failed on both attempts). Not a layout overlap: the precondition failed. Cause: the hint's wall-clock fallback (7 s, `KEYS_HINT_FALLBACK_MS`) fires before the sim's FIGHT! banner ends when SwiftShader start-up is slow, so the hint is visible early.
Fix: fallback raised to 30 s (the banner event is the real trigger); dom tests updated (arcade-keys-hint, arcade-versus); the e2e precondition message now prints the hint's visibility/opacity/display. Overlap assertions untouched.
After: PC run 27 passed, 0 failed, `--repeat-each 3`, queue job raw-20261217-101543-short-e476f0 (exit 99 only because the run tested the uncommitted snapshot, not HEAD). Dom tests 28/28.
