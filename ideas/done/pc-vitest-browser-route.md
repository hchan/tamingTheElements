---
status: done
added: 2026-12-16
priority: medium
sim: no
size: M
---

# Route `pnpm test:browser` (vitest `--project browser`) to the PC

Owner approved a PC route for `tests/browser/determinism.browser.test.ts` (chromium, firefox, webkit). Today `tools/ci/offload-routes.json` has `test:browser` on the Mac and `buildSpec` in `tools/ci/e2e-route-remote.ts` only builds playwright and e2e-flake jobs.

## Blocked: owner action first (found 2026-12-16)
Nothing in the repo or `pnpm pc:probe` says the PC has Firefox and WebKit installed. docs/TESTING.md says e2e uses chromium only, and `playwright install chromium firefox webkit` is documented only as a one-time local step. `pc:probe` reports load, RAM, disk, GPU and lanes, not engines. The builder did not check by hand over ssh and did not install anything (WP rule: no hand ssh).

Owner steps, on the PC clone (WSL Ubuntu), run by the owner:
1. `corepack pnpm exec playwright install chromium firefox webkit`
2. `corepack pnpm exec playwright install-deps firefox webkit` (system libraries; needs sudo)
3. Confirm with a one-off headless launch of each engine (or `corepack pnpm exec vitest run --project browser` in that clone).
4. Reply or flip this idea to `planned`, so a builder can continue.

## Build plan (after the owner action)
- New job kind `vitest-browser`: command `corepack pnpm exec vitest run --project browser`, env without `TTE_E2E_RETRIES`, lane `short` (or `unit`; decide by measured time), `preflight: true` (frame check is irrelevant to vitest; set false if the job spec allows).
- Router: accept the kind (`tools/ci/e2e-route-args.ts` Kind, `buildSpec`, `pickLane`), PC only, no Mac fallback, exit 94 when the PC is down; print `e2e ran on: PC (...)`.
- `tools/ci/offload-routes.json`: `test:browser` placement `pc` (no fallback); update `tests/repo/offload-routes.test.ts` (it pins `test:browser` to mac today).
- Repo test (fails without the change): `buildSpec` for the new kind yields the vitest command, and the routes file lists `test:browser` as `pc`.
- Docs: docs/TESTING.md "Routing e2e to the PC" and the `pnpm test:browser` row.

## Progress (2026-12-16)
- Owner approved the engine install. Done through the job server (gate-kind job on the cpu-unit lane): `playwright install chromium firefox webkit` (job raw-20261217-035052-unit-595bf5, rc 0), then a headless launch of each engine (job raw-20261217-041744-unit-86e8bc, rc 0): chromium 158.0.8127.18, firefox 159.0, webkit 27.2. No `install-deps` was needed (no OWNER ACTION).
- Built: router kind `vitest-browser` (`pnpm test:browser:pc`), cpu-short lane, PC only; `test:browser` placement `pc` in offload-routes.json; tests in tests/repo/e2e-route-vitest-browser.test.ts.
- NOT yet verified end to end: two router runs of tests/browser/determinism.browser.test.ts (jobs raw-20261217-042339-short-66798f, raw-20261217-043930-short-1d48f5) waited about 15 min in the cpu-short queue, then ended `cancelled` (rc 130) with no output. Probable cause (unverified): the server reaper "no follower polled for 15 min" (ctl.py reap_queued), because waitTurn polls `ahead`, which may not count as a follower poll; an ssh banner timeout also appeared. Next: rerun when cpu-short is idle, and check whether `ahead` refreshes the follower timestamp.

## Outcome (2026-12-20)
Reaper cause already fixed (tools/gpu-queue/client.ts:327-328 polls `log`, so it counts as a live follower). Two `pnpm test:browser:pc` runs, one after the other, both exit 0 (3 files, 57 tests passed on chromium, firefox, webkit). Run 2 reused run 1's job (same tree, "requested 94bec9d, ran 2cded82 (same tree, reused job)"), so it confirms the route but is not a second fresh execution.
- e2e ran on: PC (queue job raw-20261220-135941-short-b83e47, short lane, sha 2cded82 = snapshot of HEAD 6b86dbd, 2026-12-20T05:59-08:00) -> exit 0
- e2e ran on: PC (queue job raw-20261220-135941-short-b83e47, short lane, sha 2cded82 = snapshot of HEAD 6b86dbd, 2026-12-20T06:00-08:00) -> exit 0
- Test: tests/repo/e2e-route-vitest-browser.test.ts
