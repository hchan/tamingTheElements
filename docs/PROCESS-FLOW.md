# Process flow: builder, merge queue, PC gate, nightly

Pictures of the current builder, queue and e2e process. Each diagram is followed by the files that implement it. The long-form
descriptions stay in [OPTIMISTIC-CI.md](OPTIMISTIC-CI.md), [TESTING.md](TESTING.md) and `.claude/rules/*.md`; if a picture and the code
disagree, the code wins and this page is stale. Times are local. No hosts, addresses, users or keys appear here by design.

## 1. Builder to review to merge queue to main

```mermaid
flowchart TD
  P["pool:check slug --claim"] --> B["Builder in its own worktree"]
  B --> C["One local commit"]
  C --> G["Check: gate:commit for risky paths,<br>check:builder otherwise"]
  G --> R["Review: first pass, max 2 rounds"]
  R --> A["mq-add: refusals, then queue line"]
  A --> Q["mq.queue"]
  Q --> M["mq-runner: merge:queue, one at a time"]
  M --> K["Post-merge cheap check"]
  K -->|green| MAIN["Local main, never pushed"]
  K -->|new red| UNDO["Reset to pre-merge, rc 7"]
  M -->|"rc 4, 5, 7, 8, 10"| BRIEF["Resolve brief in ready.md"]
  BRIEF --> B
```

- Claim: `tools/ci/pool-check.ts` records shared-file and sim claims; `tools/ci/mq-add.ts` releases the claim (`pool:check --release`) when the merge returns rc 0. Exit codes are in [OPTIMISTIC-CI.md](OPTIMISTIC-CI.md).
- Commit then gate: a builder makes one local commit before any gate (`.claude/agents/`, coordinator-loop rule 5); risky paths (`tools/ci/risk-paths.ts`) need `gate:commit` in the worktree first.
- Review is capped (coordinator-loop rule 9 in `.claude/rules/coordinator-loop.md`): fix only Blockers and Majors, at most 2 rounds, one idea file for minors.
- Queue: `tools/ci/mq-add.ts` refuses scratch paths (rc 68), a branch with 0 commits ahead (rc 69), failed eslint (rc 70), note-only and duplicate diffs (rc 71, 72), a `--slug` that differs from the closed idea (rc 73), then appends a line to `~/claudetmp/mq.queue`. `tools/ci/mq-runner.ts` is the single serial runner and runs `pnpm merge:queue` (merge lock, `--no-ff`, conflict-marker scan, never pushes). The runner drops a row after its first failure (every rc except 6, 13 and 17, which wait); `tools/ci/mq-drop.sh <branch>` removes a queued branch by hand.
- Cheap check: with `.claude/optimistic-merge.on` the post-merge check is typecheck, depcruise and eslint of changed files, else `gate:fast`; with `.claude/no-laptop-gates.on` it is skipped (`postMergeMode` in `tools/ci/merge-queue-pure.ts`). A new red is undone with exit 7. A PC freeze lets only `--fix` rows run (`nextRow` in `tools/ci/mq-runner-pure.ts`).

## 2. PC gate, job server lanes and the e2e router

```mermaid
flowchart TD
  T["pc:gate tick"] --> W{"22:30 to 07:00?"}
  W -->|yes| N["No new submit, only collect or expire"]
  W -->|no| S["Submit gate:commit on local main<br>if the sha is new"]
  S --> L["Raw lane cpu-short, unit gate job"]
  L --> V["Verdict in pc-gate-status.json"]
  V -->|green| CL["Clear freeze"]
  V -->|"first red"| FZ["Freeze: only --fix merges"]
  V -->|"not run: 93, 94, 97, 125"| RF["Re-freeze, no verdict"]
  E["pnpm e2e"] --> D{"PC reachable?"}
  D -->|yes| PCR["PC: short lane or full lane"]
  D -->|"no, 150 tests or fewer"| MAC["Mac fallback with load guard"]
  D -->|"no, full run"| X["Exit 94, never the Mac"]
```

- Tick: `tools/ci/pc-gate.ts` with pure decisions in `tools/ci/pc-gate-logic.ts`; opt-in via `.claude/pc-gate.on`. The job is a `kind: gate` unit job on the `cpu-short` lane (`tools/ci/pc-gate-real.ts`) and only cancels its own job id.
- Window and timers: cadence (hourly, only if main changed, quiet 22:30 to 07:00) is in [OPTIMISTIC-CI.md](OPTIMISTIC-CI.md#cadence). Code constants: `WINDOW_START_MIN` 22:30 (the nightly owns the PC); `SUPERSEDE_PENDING_MS` 30 min and `STALE_PENDING_MS` 60 min for a pending job; a running job is cancelled only once it has run `RUNNING_CANCEL_MS` 45 min.
- Freeze: the first red verdict freezes main at once (reason `red on main`; only `--fix` merges land, see the [cadence](OPTIMISTIC-CI.md#cadence) table); a pass clears it; the merge queue reads it through `isFrozen` (`tools/ci/merge-queue-pure.ts`). Exits 93, 94, 97, 125 are not-run, never red.
- Lanes: raw job lanes are `cpu-short` (unit gate jobs, lane `unit` on `cpu-short`), `cpu-full` (full e2e, default via the queue) and `cpu-unit` (builder unit gate; an older server without cap `raw-lane-unit` gets `cpu-short`); `RawLane` is defined in `tools/gpu-queue/client-pure.ts` and re-exported by `tools/gpu-queue/client.ts`; short e2e lane choice is `pickLane` in `tools/ci/e2e-route-lanes.ts`; `gpu` is not a raw lane (art jobs go through the GPU queue script); rules in `.claude/rules/gpu-pc.md`, setup in `tools/dev/pc-setup.sh`. Reach the PC only through `pnpm gpu:*`.
- Router: `tools/ci/e2e-route.ts` is PC first; lane by test count (`pickLane` in `tools/ci/e2e-route-lanes.ts`, over 150 tests is full); placement data is `tools/ci/offload-routes.json`; probe with `pnpm pc:probe`. Policy details in [TESTING.md](TESTING.md) "Routing e2e to the PC".

## 3. Nightly timeline

```mermaid
flowchart TD
  A23["23:00 nightly:submit"] --> Q1["Queue important-tier e2e on cpu-full<br>(--tier important)"]
  Q1 --> PRE["Precheck: gate:commit on the tip<br>result in nightly-precheck.json"]
  PRE --> A02["02:00 collect-and-fix"]
  A02 --> CC["Collect: pass, red or not-run"]
  CC -->|"green or known-red only"| PCN["pushCleanNight: gate:commit --full --force,<br>then plain fast-forward push"]
  CC -->|"new reds"| FX["Fix loop: claude rounds, merge, re-run"]
  FX --> SC["pushLastGreen second chance"]
  SC -->|"tonightNotRun"| NP["Nothing pushed"]
  PCN --> PG["Dispatch Pages build"]
  SC -->|"clean run found"| PG
  A02 -.-> A05["05:00 diagnose slot"]
  A05 -->|"exit 20 or 21"| FX2["nightly-fix run --resume-night"]
  FX2 --> HS["07:00 hard stop"]
  FX2 -->|"green on merged sha"| PG
```

- 23:00: `tools/ci/nightly-e2e.ts submit` (launchd template `tools/ci/launchd/dev.tte.nightly-e2e.plist.tmpl`, installed by `pnpm nightly:install`) checks out the tip of local main in `.scratch/nightly-wt`, queues the `important` tier (`--tier important`; the `rest` tier runs weekly, Sunday 10:00, `WEEKLY_REST_JOB`; the full suite only by hand), then runs the precheck (`tools/ci/nightly-precheck.ts`, 90 min cap, never changes the submit exit code).
- 02:00: `tools/ci/nightly-fix.ts collect-and-fix` waits for the run (retries to 04:30), then `pushRoute` picks clean push or fix loop (`tools/ci/nightly-push.ts`). `pushCleanNight` runs `gate:commit --full --force` on the tested sha and pushes exactly that sha, plain, never forced.
- Second chance: `pushLastGreen` pushes only the newest clean run that origin/main can fast-forward to, never the tip; `tonightNotRun` (not-run or pending) means nothing is pushed.
- 05:00: `tools/ci/nightly-diagnose-slot.ts` runs `nightly:diagnose`; on exit 20 or 21 it runs `nightly-fix.ts run --resume-night`. 07:00 is the hard stop (`deadlineFor` in `tools/ci/nightly-fix-logic-schedule.ts`); fixes stay on a local branch after it. Spend cap and no-progress stops: [TESTING.md](TESTING.md) "Nightly loop stops".
- Pages: only the daily cron, a manual dispatch, or `dispatchPages` after a push builds Pages (`tools/ci/nightly-push.ts`); a push alone does not.

## 4. Failure notification path

```mermaid
flowchart TD
  TK["pc:gate tick"] --> NF["pc-gate-notify.ts"]
  NF --> LOG["pc-gate-notify.log:<br>RED, GREEN, HEARTBEAT lines"]
  LOG --> MON["Coordinator Monitor tail -F"]
  ND["pnpm nightly:diagnose"] --> X0["exit 0: fine"]
  ND --> X20["exit 20: NOT PUSHED, print brief"]
  ND --> X21["exit 21: NOT PUSHED, brief already launched"]
  ND --> X22["exit 22: unavailable (git failed), not fine, launch nothing"]
  X20 --> ID["Idea file, pool:check --claim, builder"]
  ID --> MK["nightly:diagnose --mark"]
  X21 --> NOP["Launch nothing again"]
  SL["05:00 slot ends without a push"] --> NL["nightly-diagnose.log line plus<br>nightly-diagnose-status.json"]
```

- PC gate lines: `tools/ci/pc-gate-notify.ts` appends one deduped line per state change to `$HOME/claudetmp/pc-gate-notify.log` (override `TTE_GATE_NOTIFY_FILE`): `pc-gate RED sha=.. stage=.. <file:line> log=..`, `GREEN` on recovery, and a `HEARTBEAT` every 4 h (a missing heartbeat means a dead tick). Coordinator-loop rule 6 re-arms the Monitor on expiry.
- Night check: `tools/ci/nightly-diagnose.ts` exits 20 (`EXIT_NEEDS_FIX`), 21 (`EXIT_MARKED`), 22 (`EXIT_UNAVAILABLE`, git itself failed: state unknown, treated as not run, never as fine) or 0. NOT PUSHED means a status says `pushed:false` with something to push, or after 05:00 (`MISSED_PUSH_CHECK_HOUR`) origin/main has not moved since the 02:00 slot while main is ahead.
- Coordinator reaction (coordinator-loop rule 1): on 20 file the idea, claim, launch the builder, run `--mark`; on 21 launch nothing; on 22 report it and launch nothing (not fine).
- Slot output: `tools/ci/nightly-diagnose-slot.ts` writes one line to `$TTE_GATE_NOTIFY_FILE` or `$HOME/claudetmp/nightly-diagnose.log` when the loop ends without a push, plus `tte-gate/nightly-diagnose-status.json` for the morning tick.

## 5. e2e failure paths

The router exit table. Codes come from `E2E_EXITS` in `tools/ci/e2e-result.ts`; `tests/repo/e2e-exit-table.test.ts` fails when a code is in one and not the other. Unless a row says otherwise the builder stops and reports the code and the `e2e ran on:` line, never retries and never uses the Mac.

| Path | Exit | Detects | Builder next | Coordinator next |
| --- | --- | --- | --- | --- |
| pass | `0` | all specs green | copy the `e2e ran on:` line | none |
| spec red on branch | `1` | failing specs on the branch | rerun the same spec on main in the same router job | fix or record as known red |
| red on branch, green on main | `1` | branch-only failure | report both `e2e ran on:` lines | send back to the builder |
| flake | `1` | passes on retry | report as flaky | repeat runs before and after any fix |
| known-red only | `1` | every red is in `tools/ci/known-red.json` | report | none new; push allowed |
| usage | `2` | bad router arguments | fix the arguments | none |
| upload or fetch failed | `3` | job server upload or result fetch | stop and report | check the job server, rerun once |
| no runner | `89` | no PC slot within the wait | stop and report | wait for the PC |
| bundle verify | `92` | built bundle fails verification | stop and report | check build output and the PC clone |
| job lost | `93` | PC job vanished or memory guard | stop and report | resubmit when idle |
| PC down | `94` | ssh or probe failed | stop and report | `pnpm pc:probe`, start no e2e briefs |
| PC busy | `95` | another job holds the PC; nothing was tested (also `check:builder` and `gate:fast`) | stop and report | wait, never kill it |
| frames stall | `96` | frame counter stopped | stop and report | check PC health, rerun once alone |
| setup or disk | `97` | missing token, setup or disk | stop and report | `pnpm gpu:setup`, check `tte.remote` |
| teardown hang | `125` | vitest printed its summary or stalled and the watchdog killed the job | not a test failure: report, rerun when idle | `docs/OPTIMISTIC-CI.md`, idea `pc-gate-vitest-teardown-hang-watchdog` |
| line filter | `98` | `file:line` spec argument | pass the whole file, use `--grep` | none |
| run-sha mismatch | `99` | run sha differs from HEAD | stop and report | rerun on the right sha |
| queue cap | `75` | internal Mac retry marker, never reported | none | none |
| timeout | `124` | hard timeout | stop and report | rerun once alone |
| interrupted | `130` | cancelled or interrupted | stop and report | resubmit if unintended |
| ssh gave up | `255` | ssh failed repeatedly | stop and report | `pnpm pc:probe`, check the alias |

## Known gaps

- Four nightly stages read `pc:gate` status (`readsPcGate` in `tools/ci/nightly-sim.ts`): `nightly-push.ts`, `nightly-diagnose.ts`, `nightly-diagnose-slot.ts` and `nightly-fix.ts`. Three do not: `nightly-collect-precheck.ts`, `nightly-fix-loop.ts` and `nightly-fix-prep.ts`, so a PC freeze does not change those.
- `gate:commit` is placed on the Mac in `tools/ci/offload-routes.json`, while `pc:gate` runs `gate:commit` on the PC (the nightly precheck and push gate run it in `.scratch/nightly-wt` on the Mac). The two can disagree on the same sha. The `unit-gate` row in the same file places the vitest part on the PC first.
- `dev.tte.pc-gate-tick` (`PC_GATE_JOB` in `tools/ci/nightly-install.ts`, every 300 s) is installed by `pnpm nightly:install` and runs `pc:gate tick`, as [OPTIMISTIC-CI.md](OPTIMISTIC-CI.md) "Known gaps" says.
