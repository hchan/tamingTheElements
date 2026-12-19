---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---

# PARITY.md and TESTING.md claims checked against the repo

Checked test file paths, vitest project names, npm script names, lane and threshold constants (PC_SHORT_*, retry-89, 150-test lane limit,
240 s timeout, rotating portrait spec count) against source. PARITY.md showed no drift (its rows are pinned by `tests/repo/parity.test.ts`).

Two drifts in the TESTING.md command table, fixed and pinned by `tests/repo/testing-md-script-rows.test.ts`:

- the `pnpm test` row omitted `tests/sim/`, which the `repo` project includes;
- the visual row omitted `visual:abilities` and `visual:stills`.

Closed 2026-12-19: shipped in 183be33a8
