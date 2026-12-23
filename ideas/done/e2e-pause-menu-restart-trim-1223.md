---
status: done
added: 2026-12-23
priority: medium
---
# e2e pause-menu Restart test trim

files: tests/e2e/pause-menu.spec.ts
goal: pause-menu.spec.ts (@smoke, 3 tests, 56 s) has Restart at 28 s, twice its siblings. Find the slow wait after Restart (probably a real-time intro or a poll for the new arena) and replace it with tick stepping or one waitFor on the new arena, keeping the smoke tag and every expect.
test: Run the spec through the e2e router before and after (2 runs each), then run `pnpm e2e:smoke` once, and copy the `e2e ran on:` lines.
acceptance: Restart test 40% or more faster, smoke green, no assertion removed.

## Outcome

NO-GO (2026-12-23). Restart is 2.7x its siblings on the PC (11.9 s vs 3.9 s and 4.5 s; e2e ran on: PC, job raw-20261223-153424-short-72f4c9, sha 899e7fc, exit 0), so load did not inflate it. But the time is not a slow wait. A scratch probe (job raw-20261223-153527-short-3e3dea, not committed) timed the steps in the Restart test: enterFight 2.0 s; `#pauseRestart` click returns after 4.8 s (the restart rebuilds the arena scene on the main thread, so the click blocks); waitForArena after it 1.1 s; the unpaused and hidden expects 0.1 s. About 6 s is the real scene rebuild (SwiftShader), and no wait, waitFor or tick stepping in the spec can shorten it. A 40 % cut would need an app change (faster restart), out of scope for this spec-only brief. Spec left unchanged.
