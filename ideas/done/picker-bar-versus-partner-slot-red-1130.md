---
status: done
priority: medium
added: 2026-11-30
sim: no
size: S
---

# picker-bar "Versus 2v2 partner slot above the bar" red on PC rerun 2026-11-30

Found by known-red-verify-1130 (PC job 20261130-073135-short-a3dccc, main 0efbd0406). `tests/e2e/picker-bar.spec.ts:87` "Versus 2v2 at 1280x720 > the partner slot is visible above the bar at scroll 0" failed on both attempts: expected <= 633.28, received 666.27 (slot bottom 33 px below the bar top). Not in known-red.json (the open picker-bar entry is the Play spec, which passed). Not yet stress-run; PC load1 max was 46 during the job, so a layout race is possible, but a fixed 33 px offset on both attempts looks like a real layout regression at 1280x720. Next: `pnpm e2e:flake --repeat 10 --grep 'partner slot is visible above the bar'`, then fix or record.

Also seen, flaky (passed on retry): `keyboard.spec.ts:46` "tab order follows the visual order and focus is clearly visible" failed once with status text "Invalid JSON: Unexpected non-whitespace character after JSON at position 148" instead of "Save written." (a save-import status race in the test setup).

## Fix 2026-11-30 (picker-bar-versus-partner-slot-red-1130), UNVERIFIED by the spec
Combined 2c0ed2686 (26 px option segments, no row gap) and 673352f24 (heading 1.4em, margins 0.05em); measured headless at 1280x720 by the latter: partner bottom 645 -> 627, bar top 632 (clears by 5 px). PC down (exit 94): owed `pnpm e2e -- tests/e2e/picker-bar.spec.ts` (before/after repeats of the partner-slot test) and a Versus 2v2 screenshot at 1280x720.

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- Done: the owed picker-bar.spec.ts repeats ran green on the PC (see Verified 2026-12-01, commit 69c7929c7). The keyboard.spec.ts:46 save-import status race is a separate flaky, not part of this idea.

## Verified 2026-12-01 (picker-bar-versus-partner-slot-red-1130)
The fix on main (picker-compact.css, 392544599) passes: `pnpm e2e -- tests/e2e/picker-bar.spec.ts --repeat-each=5 --grep 'partner slot is visible above the bar'` 5/5 green on the PC (job 20261201-014437-short-47f771, tree 0155c0e50). No before-fix repeat on this tree (fix was already merged; the original failure was 2/2 on 0efbd0406). The keyboard.spec.ts:46 save-import status race remains a separate flaky, not covered here.

## Outcome
Fixed by picker-compact.css (392544599); pinned by tests/e2e/picker-bar.spec.ts ("partner slot is visible above the bar"), 5/5 green on the PC (job 20261201-014437-short-47f771), verified in commit 69c7929c7.
