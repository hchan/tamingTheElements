---
status: done
added: 2026-12-01
source: nightly-four-nights-no-pass
---
# Rerun five specs that failed only in the 11-28 evening nightly

Five specs failed only in the 11-28 evening nightly run, at sha 8057dd3:

- tests/e2e/a11y.spec.ts
- tests/e2e/arcade-tag.spec.ts
- tests/e2e/arena-smoke.spec.ts
- tests/e2e/battle-teardown.spec.ts
- tests/e2e/parity/golden-paths.spec.ts

Rerun them in one `pnpm e2e -- <specs>` call on the PC. Green: move to done with the evidence. Red: fix outside src/core, sim data and goldens, at most 3 rounds.

## Result (2026-12-01)

Rerun on main sha 2d88847 (branch commit ff4f8f5): all five specs green, 30 passed, 0 failed.
e2e ran on: PC (queue job raw-20261202-050419-short-73d8c9, short lane, sha ff4f8f5) -> exit 0. The 11-28 reds did not reproduce (flake).
