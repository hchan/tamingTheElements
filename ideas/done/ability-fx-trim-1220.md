---
status: done
added: 2026-12-20
priority: high
class: process
---

# Trim tests/e2e/ability-fx.spec.ts

Owner SUPER HIGH: nightly important e2e 15-30 min. The spec took about 179 s (27 tests) per tools/ci/e2e-durations.json. Snag-pop test at one viewport; the per-cast screenshot loop cut to one hero per element. Snag lash and super-burst tests stay.

## Outcome

Cast-shot cases cut from 16 to 4 (one hero per element: rokcore, echo, lavax, curomo); snag-pop already one viewport; snag lash and super tests kept. Tests 27 to 15 (durations file said 179 s; before-run). After: PC run 15 passed, 3m42s total job wall time incl. setup. Run on eba69bfea: PC e2e 20261221-025751-short-fa3be4 15 passed.
