---
status: idea
added: 2026-12-23
sim: no
size: S
priority: high
---

# Night 2026-12-23 NOT PUSHED: gate:commit red on load-induced test timeouts

The 02:00/05:00 push job ran `gate:commit --full --force` on 52f2ba7 at 04:02 on the Mac: lint 1526 s, test 2253 s, 4 tests in 3 files failed with
"Test timed out in 240000ms" (src/core/agents/scripted-ai/index.test.ts:62, src/core/sim/systems/arcade/super-timing.test.ts:55, one more not
kept in the log tail). Mac load1 was up to about 129 from builder sim runs. Hypothesis: load, not a code bug. Verify, then add a narrow guard in
tools/ci: a gate red that is only "Test timed out" at high load1 is labelled "load-induced timeout" and retried once.

## Outcome

Cause: load, not a code bug. The log kept only the last 40 lines of the red, so two of the 3 failing files are named (`src/core/agents/scripted-ai/index.test.ts:62`, `src/core/sim/systems/arcade/super-timing.test.ts:55`); the third was cut off by the tail limit (GATE_TAIL_LINES). Quoted: "Error: Test timed out in 240000ms", `lint 1526.2 s`, `FAIL test 2253.4 s`, "Duration 2245.22s" (an idle-ish gate runs about 660 s: the 12-19 gate took 665 s). Rerun alone at load1 about 14: super-timing.test.ts 4.4 s + 4.2 s per test, scripted-ai/index.test.ts 3.5-5.2 s per test, whole two files 13.1 s (`.scratch/rerun.log`), against 240 s timeouts. No earlier night had a timeout-only red (12-19 and 12-21 reds were parity, lint and hook tests), and there was no guard.
Guard: `tools/ci/nightly-gate-load.ts` (`gateWithLoadRetry`), wired into the push job's gate:commit in `tools/ci/nightly-push.ts`: a red of only "Test timed out" with load1 at or above 20 (cpu-slot's `CPU_ADAPTIVE_LOAD1`) at gate start or at the red is labelled "load-induced timeout" in the status blockers and the gate is re-run once (not past the hard stop).
Test: `tests/repo/nightly-gate-load.test.ts` and the "load-induced timeout" block in `tests/repo/nightly-push.test.ts` (the two retry tests fail on main's nightly-push.ts).
