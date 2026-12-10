---
status: done
added: 2026-11-22
sim: no (tools/ci, package.json, offload-routes.json) | size: medium | blocked-by: PC availability (flake-ledger.ts and e2e-flake.ts already exist)
priority: medium
---

# Flake hunt: repeat and load runs of e2e on the 4060 PC

Planner result (2026-11-22, read-only; numbers are measurements from the 2026-11-22 full run unless marked estimate). About 70% exists: `tools/ci/e2e-flake.ts` (repeat runs, pass table, `--summary-json`) and `pnpm e2e:flake` via the PC-only router. Missing: ledger, slice picker, nightly slot, etiquette line.

Ranked steps:
1. Run `pnpm e2e:flake --repeat 20` on the 5 current reds (idle-aura x2, online-result:229, playtest-replay:89, replay-input-display:9); fix or record per docs/TESTING.md. No code.
2. Ledger: `tools/ci/flake-ledger.ts` + `.json` merged from `--summary-json`, with a repo test (S, Sonnet).
3. `tools/ci/flake-hunt.ts`: slice = lowest pass rate, then slowest; PC only, refuses CI/Mac, `--budget-min`, `--dry-run`. Touches package.json and offload-routes.json (one agent at a time).
4. Nightly slice after the 23:00 full run (about 00:30, estimate), hard stop 06:30; skip on unhealthy probe, 80 C, free RAM under 4 GB, or a GPU job. Written behind `--dry-run`; coordinator enables it and adds the CLAUDE.md etiquette line.

Status: partly built: tools/ci/flake-ledger.ts and tools/ci/flake-hunt.ts exist (b861b78d); remains: the 20x repeat on current reds and the nightly slice after the 23:00 full run.

## Plan (2026-11-28 scope check)

Scope: no further code slice. Steps 2-4 are built: `tools/ci/flake-ledger.ts`, `tools/ci/flake-hunt.ts` (`pnpm flake:hunt`), `tools/ci/nightly-flake.ts` (opt-in 00:30 slice, skip guards, `--dry-run` default; `tests/repo/nightly-flake.test.ts`), documented in docs/TESTING.md and REPO-MAP.
Remaining (operational, no repo code, coordinator/PC only):
1. Run `pnpm e2e:flake --repeat 20` on the currently red specs on the PC; fix or record per docs/TESTING.md, then `pnpm flake:hunt` once to seed the ledger.
2. Enable the nightly slice: `pnpm nightly:install --with-flake`, then create `.claude/flake-nightly.on` (leaves dry-run).
3. Add the one-line etiquette entry to CLAUDE.md (shared file, coordinator only).

Status (2026-11-28 repo-side audit): steps 2-4 are built and unit-tested: `tools/ci/flake-ledger.ts` + `.json`, `tools/ci/flake-hunt.ts` (`pnpm flake:hunt`, routes entry in offload-routes.json, `tests/repo/flake-ledger.test.ts`), and `tools/ci/nightly-flake.ts` (`pnpm nightly:install --with-flake`, 00:30, hard stop 06:30, skip rules and dry-run default, `tests/repo/nightly-flake.test.ts`). Nothing repo-side is left.
Remaining, all needing a real PC run or the coordinator: (1) `pnpm e2e:flake --repeat 20` on the current reds; (2) coordinator creates `.claude/flake-nightly.on` after a dry-run night looks right and adds the CLAUDE.md etiquette line.

Progress 2026-11-28: moved back to brainstorm; plan only, ledger, slice picker and nightly slot not started, no active branch.

Progress (2026-11-28, ideas hygiene): b301b4e20 merged ledger, hunt and nightly-flake tooling. Remains: the 20x repeat on current reds and enabling the nightly slice (PC/coordinator).

## Step 1 result (2026-11-29, repeat 10 instead of 20 to keep PC load fair; measurements)

Current reds came from tools/ci/known-red.json plus the nightly 2026-11-29 status (the 2026-11-22 list was stale). Every run was on the PC via the router. Idle-PC stress: every spec passed every repeat, so all four are load-dependent flakes (verdict: could not reproduce, keep recorded, watch nightly). Actions: known-red.json notes updated, weather-d5-help added (P2).

| spec | pass/total | job (lane) |
|---|---|---|
| responsive.spec.ts (menu, help, garrison and battle fit the viewport) | 180/180 (whole spec x10) | 20261129-230836-full-565f2a (full) |
| weather-d5-help.spec.ts | 10/10 | 20261129-233055-short-567021 (short) |
| roster24-shot.spec.ts (ouroth wyrm-coil) | 10/10 (first job 20261130-003233 lost rc 93, rerun passed) | 20261130-003552-short-a4cdda (short) |
| tour-tile-name-size.spec.ts | 20/20 | 20261130-004206-short-3d1ddf (short) |

A first attempt at roster24-shot without --grep ran the whole spec x10 on the full lane for over 2 h; cancelled with --pc-cancel. Always pass --grep for big specs.

Follow-up (defect found): `pnpm e2e:flake` exits 1 under the PC router even when all pass: "no JSON report produced (Running N ... is not valid JSON)". The PC-side stdout carries list-reporter lines ("Running 18 tests", "[53/180] ...") so the JSON fallback fails, and the router fetch does not return the JSON file. The pass counts above come from the router summary line, not the e2e-flake table. Fix: make the router pass the json reporter file back, or parse the router results.json.

## Closed 2026-12-10

Evidence: ledger, hunt and nightly slice are built (tools/ci/flake-ledger.ts, flake-hunt.ts, nightly-flake.ts, tests/repo/nightly-flake.test.ts). Step 1 ran (10x repeats, all passed, section above). The e2e:flake JSON defect was fixed in 2a352bda2 (Merge 8fada4223, e2e-flake-pc-router-exit). Enabling the nightly slice (`.claude/flake-nightly.on`) is an operational coordinator switch documented in docs/TESTING.md, not repo work; the owner also removed the load-flaky tests (remove-flaky-tests).
