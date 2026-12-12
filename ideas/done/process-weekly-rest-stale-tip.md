---
status: done
added: 2026-12-11
priority: high
sim: no
---

# Weekly rest e2e picks a stale tip

Measured: the weekly rest tier (`tsx tools/ci/nightly-e2e.ts submit --tier rest`, log `~/Library/Logs/dev.tte.nightly-e2e-weekly-rest.log`, last ran 2026-12-06 10:05) printed `target c7e7fa5 (tip: no PC-gate green sha)`, `precheck gate:commit at c7e7fa5: FAIL`, `not-run (precheck failed ...; not submitted)`. c7e7fa597 is dated 2026-12-02, far behind local main on 2026-12-06. Next weekly run: Saturday 2026-12-13.

Cause: `restDeps` (tools/ci/nightly-rest.ts:15-17) moves `statusDir` to `tte-gate/rest/`, and `targetInput` (tools/ci/nightly-e2e.ts:209-250) read `pc-gate-status.json`, the run ledger and `pc-gate-history.jsonl` from that subdir, where they never exist, so there was never a PC green and the rest tier fell back to tip plus a Mac precheck.

Fix: read the PC-gate files from the parent of the rest subdir; test `tests/repo/nightly-rest-target.test.ts`.

Progress: fixed in worktree branch, see commit `(process-weekly-rest-stale-tip)`.

Outcome 2026-12-11: merged as dbb39b8d4; restDeps now reads PC-gate files from the parent dir (tests/repo/nightly-rest-target.test.ts).
