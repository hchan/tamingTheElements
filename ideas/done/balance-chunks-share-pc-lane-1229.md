---
status: done
added: 2026-12-29
priority: medium
---

# A busy PC lane reads as a red test in check:builder

Measured 2026-12-29: `check:builder --pc-only` ended with exit 1 although no test ran; its PC unit job waited 603 s for the lane
and ended `PC busy: lock wait timed out` / `job end rc=95`. First suspicion: chunks of a long `balance:pc` run kept winning the lane.

- Make a PC lane timeout its own result with a plain sentence, not a generic exit 1.
- Check whether `balance:pc` needs to give way between chunks.

## Outcome

**Busy result (fixed).** `runOnPc` (`tools/ci/gate-pc.ts`) turned the job's 95 into 1, so `check:builder --pc-only`'s retry on a
busy PC never ran either. It now exits 95 with `PC busy, nothing was tested`; `coord:tick` prints such a ledger row as `BUSY`, not
`FAIL`, and the builder gate line counts `rc=95` as pending. Tests: `tests/repo/gate-pc.test.ts`,
`tests/repo/builder-gate-collect.test.ts`, `tests/repo/builder-gates-line.test.ts`.

**Giving way between chunks (not built: the suspicion was wrong).**

- All 41 wait lines of the failed job say `slot b: full lane held`. A held full lane (`locks/full.lock`) refuses both unit slots,
  for a balance chunk as much as for a check.
- The chunk named as the holder is a stale name (`unit.lock.holder` is never removed): that chunk ended about 35 s into the wait.
- One balance chunk fills one of two unit slots, and the measured pause between chunks was 16 to 22 s (estimated from four
  `health.csv` files), longer than the 15 s poll.
- What held the full lane was not determined. A pause or yield in `balance:pc` would not have changed this run.
