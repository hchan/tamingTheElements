---
status: in-progress
priority: low
added: 2026-12-08
---

# sim:net rejects out-of-range --loss/--dup/--reorder and fractional integer flags

`tools/sim/run-net.ts` `num()` only rejects negative and non-finite values, so `--loss 10` (meant as a percent) means 100 percent loss and
`--ticks 2.5` is accepted. Reject --loss/--dup/--reorder above 1 and non-integer --ticks/--delay/--rollback with `bad --<flag>` and exit 2.
