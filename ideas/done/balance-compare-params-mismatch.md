---
status: done
added: 2026-12-13
priority: medium
---

# balance:compare ignores baseline params mismatch

`balance:compare` now compares `base.params` with the current params, prints one stderr warning naming the differing keys, and writes `paramsMatch` to the `--out` JSON. Exit code is unchanged (warning only). Fix in tools/sim/balance.ts, test in tests/repo/balance-gate.test.ts.
