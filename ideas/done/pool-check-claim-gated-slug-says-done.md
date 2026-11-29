---
status: done
added: 2026-11-29
size: S
sim: no
---
# pool:check --claim on a gated slug reports "already done"

From the pool-next-gated builder (2026-11-29): `finishedReason` now returns `gated: <why>` for gated ideas, and `pnpm pool:check <slug> --claim` also goes through `shippedReason`, so claiming a gated slug answers code 10 "already done" instead of a gated code. Gated ideas are also counted under `hidden N: ... done`.

Work: in `tools/ci/pool-check.ts` give gated ideas their own reason and exit code (or a `gated` count line), keep code 10 for truly done ideas; test in `tests/repo/pool-check.test.ts` that fails without it.

Files: `tools/ci/pool-check.ts`, `tools/ci/pool-check-next.ts`, `tests/repo/pool-check.test.ts`, `tests/repo/pool-next.test.ts`.

Acceptance: gated slug claim prints a gated reason, not done; `--next` counts gated separately; gate:commit green.

## Progress

- 2026-11-29: done. `--claim` on a gated slug exits 17 (EXIT_GATED) with the gated reason; `--next` counts gated separately (`N gated`). Exit 10 stays for truly done ideas.
