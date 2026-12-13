---
status: done
added: 2026-12-13
priority: low
---

# run-net whole-number flags

`tools/sim/run-net.ts` accepted `--seed 99999999999999999999` (unsafe integer, precision lost) and fractional `--latency` / `--jitter`.
Whole flags now require `Number.isSafeInteger` and the whole list includes latency and jitter; bad values return 2 with the usage line.
Tests in `tests/repo/run-net-args.test.ts`.
