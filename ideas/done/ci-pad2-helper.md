---
status: done
sim: no
size: S
added: 2026-12-08
---

# ci-pad2-helper

Four tools/ci modules redefine `(n) => String(n).padStart(2, '0')`. Export `pad2` from `tools/ci/time-units.ts` and import it at all four sites (local-date, detect-logic, e2e-runs, pc-greens).
