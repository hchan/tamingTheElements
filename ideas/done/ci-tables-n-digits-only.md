---
status: done
priority: low
sim: no
size: S
added: 2026-12-08
---

# --n accepts digits only in e2e-runs and pc-greens

`--n 1e1`, `0x10`, ` 5` pass Number()+isInteger. Add `intFlagValue` to tools/ci/flag-arg.ts (/^\d+$/ only, NaN otherwise) and use it in both.
