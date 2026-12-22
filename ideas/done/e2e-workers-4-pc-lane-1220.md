---
status: done
added: 2026-12-20
priority: high
class: process
---

# Full/nightly e2e on the PC: 4 Playwright workers, retries 1 (owner YES 2026-12-20)

Goal: nightly full e2e in 15-30 min (target, not measured). Owner approved `workers: 4` and `retries: 1` for the PC full lane only.

## Progress
- 2026-12-20: config reads `TTE_E2E_WORKERS` (default 1); `LANES.full.workers = 4`; router sets `TTE_E2E_WORKERS` and, for the full lane, `TTE_E2E_RETRIES=1`; test `tests/repo/e2e-workers-pc-lane.test.ts`; docs/TESTING.md paragraph. Comparison run is the owner's (command in the commit report).

## Parallel-safety findings (grep of tests/e2e, tests/e2e/support)
- No `fullyParallel`, no `mode: 'serial'`: tests in one spec file stay in order on one worker; only spec files run side by side. Specs that chain through files inside one spec (`hero-facing-sweep.spec.ts` row files then a contact-sheet test) stay safe for that reason.
- Servers: one shared `vite preview` (webServer, read-only). Online specs use `support/free-port.ts` (OS-assigned port), so no fixed-port clash. A small free-port race (port closed, then reused) is possible but unlikely.
- Browser state (IndexedDB, localStorage) is per Playwright context, so no cross-worker leak.
- Shared output dirs under `.scratch/` or `SHOT_DIR`: each spec writes distinct file names (checked by grep), so no two specs write one file. `.scratch/trap-row`, `.scratch/fx`, `.scratch/procedural-fx` are per-spec dirs. Not changed.
- Not trivially checkable by grep: timing sensitivity under SwiftShader with 4 Chromium processes (specs using wall-clock `performance.now`, `waitForFunction` with tight limits, frame-stats). Watch for new flaky passes in the first 4-worker run; do not hide them (a flaky pass is still listed as flaky). If a spec only fails at 4 workers, add it to a known-serial list here and give it `test.describe.configure({ mode: 'serial' })` is NOT enough (that is in-file); the fix is a lower worker count for that spec via its own run. None found so far.

## Probe/health guards (tools/ci/pc-job.ts), inspected, unchanged
- Queue guard: load1 <= 10 and MemAvailable >= (2048 + 1536 x workers) MB (8192 MB at 4 workers; scales with `lane.workers`). It is checked only before the run starts, up to 20 min, then exit 95. Not applied mid-run, so 4-worker load does not abort a running job.
- Health sampler: kills the job only when MemAvailable is under 1 GB twice (every 30 s). 4 SwiftShader Chromium instances are the risk here; unmeasured, watch `health.csv` (min free RAM is in the report line). GPU temperature is sampled for the record, not a kill condition.
- Gate/unit lanes and the hang watchdog are unaffected.

## Compare
Verified by reading the router: `--workers N` is parsed in `tools/ci/e2e-route-args.ts` (not for flake), `buildSpec` (tools/ci/e2e-route-remote.ts) copies it to `spec.workers` and `TTE_E2E_WORKERS`, `renderJob` emits `--workers=N`; `--pc-detach` only changes how the job is followed, so the two combine. Run one after the other (one full lane lock on the PC):
- `corepack pnpm e2e -- --full --pc-detach` (default, 4 workers), then `corepack pnpm e2e:remote -- --pc-attach <id>` to follow.
- `corepack pnpm e2e -- --full --pc-detach --workers 1` (baseline), then attach likewise.
Compare `runSec` in each job's status.json / report line, plus failures and flaky counts.

## Outcome

Shipped: 92e6eeed9, pinned by f583bcf2b.

Done 2026-12-22: superseded by the 3-vs-4 measurement (ideas/done/e2e-full-3-vs-4-workers-measure-1221.md): 3 workers 15m36s against 4 workers 17m56s, so this branch sets `FULL_LANE_WORKERS` to 3 in tools/ci/pc-job.ts (pinned by tests/repo/e2e-workers-pc-lane.test.ts).
