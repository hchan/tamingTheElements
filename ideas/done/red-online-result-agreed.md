---
status: done
added: 2026-12-15
priority: high
---

# red-online-result-agreed: nightly red "both pages end a short match and the relay records it agreed"

Nightly full e2e (sha d2d4b1c) failed `tests/e2e/online-result.spec.ts:166`: banner "Connection lost. The match ended with no winner." (expected true, got false).

## Findings (2026-12-15)

- The spec does not use a live relay or backend: `startMatch` runs an in-process relay rig (`rig.events`, `rig.sender.routes`) inside the Playwright process. No server-side behaviour and no address is involved.
- No change to `src/game/net`, `src/core/net` or the spec since d2d4b1c (`git log d2d4b1c..main` on those paths is empty).
- The banner text is the lockstep stall timeout ending the match (DEFAULT_TIMEOUT_TICKS, about 5 s, see the spec's peer-gone test), so a page that stalls for 5 s under CPU load produces exactly this failure.
- Rerun on main 05b20c8 (committed HEAD), PC short lane, `--repeat-each=3`: 3 of 3 passed (35.4 s, 27.5 s, 31.0 s).
  e2e ran on: PC (queue job raw-20261216-013333-short-840fc4, short lane, sha 1c9bc94 = snapshot of HEAD 05b20c8, 2026-12-15T17:43-08:00) -> exit 0
- Classification: not reproduced alone; most likely load-flaky in the full run (two pages plus rig, lockstep stall under a busy PC). Not recorded in known-red (a record needs a repeating red; policy in docs/TESTING.md "Pushing after a full run").

## Progress

- DONE slice: rerun 3x on main, classify (not reproduced).
- DONE slice (2026-12-17, 20 of 20 passed): stress run `pnpm e2e:flake --repeat 20 --grep "both pages end a short match"` (PC only); if it fails some repeats, consider a larger stall timeout in the rig or a wait on both pages' ready state before ticking. Watch the next nightly.

## Verification 2026-12-17 (main c15c5c0, PC short lane)

- All of the fix content is already on main (branch worktree-agent-a92e813ff0dbecdfc only adds this idea file; quickmenu-click-flake-1216 fix 761a69786 is on main).
- Round 1: `--repeat-each 10` whole spec: router exit 124 (timeout, no report), 29 of 30 completed runs passed, 1 failed (target test, 35.8 s).
- Round 2: `--grep "both pages end a short match" --repeat-each 10`: 9 passed, 1 flaky (failed once with "Connection lost. The match ended with no winner.", passed on retry). PC load1 avg 20.6, max 24.4.
  VERDICT: PUSH OK: no new repeating P0/P1 red.
  e2e ran on: PC (queue job raw-20261217-070144-short-37e60c, short lane, sha 6aa5a13 = snapshot of HEAD c15c5c0) -> exit 0
- Classification: load/timing in the in-process rig (lockstep stall timeout under PC load), not server-side. Flake rate about 1 in 10 under load, so NOT moved to done; the OPEN slice (larger stall timeout in the rig or a wait on both pages' tick progress) remains.

## Progress (2026-12-17, fix)

- IN PROGRESS: dev-only `?stallticks=N` (online-arena.ts to LockstepSession timeoutTicks); the e2e rig uses 1500 (peer-gone test keeps 250). Production default untouched. Verification: 10 of 10 passed, 0 flaky (e2e ran on: PC, queue job raw-20261217-073734-short-880826, short lane, sha 970700e = snapshot of HEAD 3137b1f) -> exit 0. Watch the next nightly.

## Progress (2026-12-17, verification of fix 3fc319361, DONE)

- Fix on main: rig-only `?stallticks=1500` (dev/test builds only; production default 250 untouched; the peer-gone test keeps 250).
- Before: 1 of 10 failed on the PC short lane (load1 avg 20.6). After: `e2e:flake --repeat 20 --grep "both pages end a short match"`: 20 passed, 0 failed, 0 flaky (load1 avg 14.7, max 19.29).
  e2e ran on: PC (queue job raw-20261217-213817-short-0db148, short lane, sha 7df4c66 = snapshot of HEAD cab8320, 2026-12-17T13:54-08:00) -> exit 2 (all 20 tests passed; only the flake JSON report fetch failed, "died before report").
- Moved to done. Watch the next nightly.
