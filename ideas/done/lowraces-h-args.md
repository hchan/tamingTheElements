---
status: done
added: 2026-12-13
priority: medium
---

# low-races h.mts strict args

`tools/sim/low-races/h.mts` took `Number(seedsS)` unchecked and ignored typo flags. It now validates seeds, level and pA/pB with `parseIntArg`,
allows only `level=`, `pA=`, `pB=`, `flat`, `void` and `detail`, and exits 2 with a usage line otherwise (`tests/repo/low-races-h-args.test.ts`).
