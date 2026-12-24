---
status: done
added: 2026-12-24
priority: high
class: process
---

# The sim speed test must not block a deploy on a slow runner

## Problem

On 2026-12-24 02:20 the GitHub Actions deploy of 939126ce1 was blocked because `tests/repo/sim-match.test.ts`
("simulates at least 5000 ticks per second") measured 4978.3. The next deploy at 05:25 passed on newer code. A fixed
absolute speed on an unknown shared runner is the suspected cause; not proven, the sim may also have become slower.

## Goal

A slow runner can no longer block a deploy, while a real large slowdown of the sim still fails the test.

## Test

`tests/repo/sim-match.test.ts`: the verdict is a pure helper with fixed-input cases.

## Outcome

Fixed (2026-12-24). The fixed 5000 ticks/s limit is now a ratio: sim ticks per million steps of a calibration workload
timed in the same process, batch by batch in turn (`tests/repo/sim-speed-verdict.ts`, limit 70). Test:
`tests/repo/sim-match.test.ts` ("sim:match speed" and "sim speed verdict").

**The sim did not get slower.** Same batch, identical tick counts (14457), 3 interleaved runs each on a loaded M-series Mac:

| Code | tsx median ticks per CPU second | vitest median |
|---|---|---|
| b18412233 (2026-12-10) | 73.1k to 74.1k | 17.9k to 18.1k |
| 939126ce1 (blocked deploy) | 68.7k to 73.1k | not run |
| main at 7b33f9478 | 67.9k to 72.7k | 18.0k to 18.6k |

Under vitest the sim runs about 4 times slower than under tsx, so the old limit was only about 3.7 times below this Mac. On
the efficiency cores (`taskpolicy -b`) unchanged code did 4.5k to 6.1k ticks/s, which straddles the old limit.

Measured ratio: about 170 on performance cores, 104 to 129 on efficiency cores, so the limit of 70 keeps 1.5 times spare on
the slower core type. A sim made three times slower (each match run 3 times, counted once) fails: ratio 60.0 at 6300
ticks/s, which the old rule would have passed. With the old rule put back, the two verdict cases (4978 ticks/s on a slow
machine; a sim three or more times slower) fail.

On x86 (the Linux test PC, `check:pc` job raw-20261224-145643-unit-9c44ef, run with the other related test files):
15338 ticks/s, ratio 154.7.

Limits: a slowdown under about 2.4 times passes on a performance core (about 2.2 times on the PC). The ratio is not
measured on the GitHub runner itself.
