---
status: done
added: 2026-12-27
priority: medium
size: S
sim: no
---

# arcade-local key hint test, 60 s timeout: headroom added with test.slow(), not a proven fix (arcade-local-hint-flake-1227)

## Problem

Full PC run raw-20261227-162059-full-f0a276 (3 workers, PC load1 about 30 to 35): the test "local Versus HUD at 960x540 (smallest)
and 1280x720 (full)" in the local Versus spec failed its first attempt with "Test timeout of 60000ms exceeded" while still in
`start()`, waiting for the arena, and passed on retry in 24.3 s. The first attempt has no trace (trace is on first retry only).

## Files

- `tests/e2e/arcade-local.spec.ts`

## Test

PC only: `corepack pnpm e2e -- tests/e2e/arcade-local.spec.ts --retries=0 --repeat-each=10 --workers 1` before and after, and the
same with `--workers 3` to put load on the arena boot.

## Acceptance

The measured cause is written down; a change is made only if the evidence supports it; no assertion is removed or weakened.

## Outcome

Change: `test.slow()` on this one test (spec only, long gate, no tag). The timeout was **not reproduced**, so this is headroom
supported by past durations, not a proven fix.

Where the time went (failed run): the first attempt was still in `start()` waiting for the arena when the 60 s ran out, so its own
55 s arena wait never reported. "arena scene never became active" in that log only means the page was closed before it could be asked.
The split between picker, Fight! click and arena load is unknown (no trace). In the passing retry's trace: page load 0.4 s, Fight!
click 3.4 s, arena wait 7.5 s, whole body about 18 s. No game stall is shown, and none is ruled out for that attempt.

Past full runs since 12-25 (3 workers): 36 to 50 s for this test, beside the two-page matches of the online result spec; 12 to 15 s
on 12-24, when it ran later beside lighter specs.

Repeat runs of the whole spec, `--retries=0 --repeat-each=10` (this test: passes, median and max seconds):

| Run | Workers | This test | Whole run | PC job |
| --- | --- | --- | --- | --- |
| before | 1 | 10/10, 13.4, 26.3 | 39/40 | raw-20261227-164835-short-d7f6f6 |
| before | 3 | 10/10, 31.1, 35.2 | 40/40 | raw-20261227-170214-short-332429 |
| after | 1 | 10/10, 13.6, 19.9 | 40/40 | raw-20261227-172721-short-a9da39 |
| after | 3 | 10/10, 26.0, 43.7 | 36/40 | raw-20261227-173905-short-22c7dc |

Other reds seen, not part of this test and not fixed:

- Before, 1 worker: the 3v3 duel test waited 55 s for the arena. The game showed "The battle could not start": three script files
  failed with `net::ERR_NETWORK_CHANGED` on the PC. The wait helper reported this as "arena scene never became active".
- After, 3 workers (load1 about 32): the late Super hold test failed 4 of 10 on 10 s polls ("both players are told to hold" three
  times, "the 31st held tick casts and spends the meter" once). That test was not edited; cause not analysed.
