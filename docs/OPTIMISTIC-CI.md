# Optimistic CI and the always-5 agent pool

Diagrams of the whole flow: [PROCESS-FLOW.md](PROCESS-FLOW.md).

This page is about the owner's machine only (agent sessions, a GPU PC, macOS LaunchAgents): a fresh clone needs none of it to build, test or play.

Plan: `ideas/done/always-5-agents.md` (owner, 2026-11-27: accept a buggy local main, keep a pool of builders running (the number is in the switch table below), let the PC gate hourly and fix reds). Everything here is **opt-in** behind a gitignored `.claude/*.on` file (`.gitignore` lists `.claude/*.on`) and
is **off by default**. Delete the file to switch a part off. On the owner's machine the switch files are on; the launchd job for metrics is not installed; `dev.tte.pc-gate-tick` (every 300 s) and `dev.tte.redmain-fix-tick` (every 600 s, `redmain-fix.ts tick`, daytime-only guard inside) are installed by `pnpm nightly:install` (see "Known gaps"). A missed slot is counted by the [SLO](#slo).

The origin side does not change: main is pushed at 23:00, 02:00 and 05:00 through `tools/ci/push-slot.ts` (owner, 2026-12-11; 02:00 after a green or known-red-only full run), Pages deploys origin/main only,
and the pre-push hook stays. A buggy local main costs at most one day without a deploy.

## Cadence (canonical)
<a id="cadence"></a>

Owner decision 2026-11-30. One table; other docs link here instead of restating it.

| When | Check | Where | On red |
|---|---|---|---|
| Every merge | `pnpm gate:fast` (run by `merge:queue`, not by the builder; the builder runs only its own tests and eslint, owner 2026-12-01; risk rows still run `gate:commit` in the worktree) | `merge:queue` | builder fixes the branch |
| Risk rows (`src/core`, goldens, baselines, sim data, test config, `tools/ci`, `package.json`) | full `gate:commit` before `merge:queue` | PC, in the worktree | do not merge |
| Hourly, 07:00-22:30, only if main changed | `gate:commit` on the tip of main | PC | first red freezes main (only `--fix` merges land) |
| 23:00 | important-tier `pnpm e2e` (`nightly-e2e.ts submit --tier important`: P0/P1 plus cheap open reds, budget 4800 s; the weekly 10:00 jobs (Sunday, Monday, Tuesday: one `--shard=k/3` each) run `--tier rest`; the full suite by hand is `pnpm nightly:submit --tier full`) of the newest PC-gate green sha (at most 6 h old, any number of commits behind main (age is the limit, `LAST_GREEN_MAX_AGE_MS`; a red PC gate lifts it, `tools/ci/nightly-target.ts`), an ancestor of main; no Mac precheck), else main's tip + Mac precheck; a last green more than 30 commits behind main (`MAX_TARGET_BEHIND_COMMITS`) falls back to main's tip inside the 22:30-07:00 window (the PC gate is frozen, so nothing fresher can appear), and elsewhere is a visible not-run status `stale target <sha7> N behind main` (`--allow-stale` overrides); skipped when that sha is the one last night tested (`tools/ci/nightly-target.ts`; `TTE_NIGHTLY_TARGET=tip` restores tip + precheck) | PC | failures fixed or recorded in `known-red.json` |
| Sunday 10:00 | weekly `--tier rest` e2e (also Monday and Tuesday 10:00, one `--shard=k/3` a day; the files outside the important set; a failed 10:00 precheck is retried once at 11:30 by `submit-retry --tier rest`; 03:00 collides with the 02:00 collect retries until 04:30 and the 05:00 diagnose slot) | PC | failures fixed or recorded in `known-red.json` |
| Every 5 min | `pnpm detect:tick` (red detector; writes `tte-gate/detect-runs.json`) | Mac | no run for 10 min or no file: `slo:check` detect breach |
| 23:00, 02:00, 05:00 | push of main (`push-slot.ts --slot 23\|02\|05`) | nightly job | 23:00 pushes the precheck-green tip when the PC gate is green at that sha, else the newest PC green (on main, ahead of origin, at most 48 h old), and only with no new nightly red; with the precheck passed but the PC gate still pending at that sha (and no fallback) 23:00 waits inside its 100 min cap and collects the finished job itself (`push-slot-pc-wait.ts`; no submit or cancel); 02:00 pushes on green or known-red-only; 05:00 runs after the fix loop; one attempt per run, Pages dispatch only on a real push; a PC freeze does not block the push |
| Every push | the Pages deploy run of the commit on origin/main, read (never rerun) by `slo:check` | GitHub Actions | `slo:check` deploy breach: view the failed log, rerun the failed job |
| Every 20 min, all day | push-deadline tick (`tools/ci/push-deadline.ts`, launchd `dev.tte.push-deadline-tick`, 5400 s timeout, kill switch `.claude/push-deadline.off`; owner 2026-12-14) | Mac, PC | origin/main is 20 h old or more and main is ahead: pushes from re-verify evidence (see below), running `pnpm reverify:reds --deadline` first if needed; with none it writes the alarm `push-deadline RED: origin/main <N>h old, no pushable evidence: <reasons>`. In the daytime it pre-runs the re-verify so 23:00 has evidence |

**Re-verify path (owner 2026-12-14: a new red no longer blocks pushing for days).** An `e2e-specs` evidence row with `reverifyOf: <full-run sha>` and `specs` counts as e2e-full proof for sha S (`tools/ci/evidence.ts`) when it passed (or is red only with known reds), re-verifies the newest full or important e2e-full row and is newer than it, and a PC gate-commit ok row exists for S. `pnpm reverify:reds [--deadline] [--dry-run]` (`tools/ci/red-reverify.ts`, `red-reverify-run.ts`) makes that row: it re-runs the new-red spec files of the newest full run (at most 20) on the newest PC green S through the PC router only (`--pc-only`), 07:00-22:30 or at any time with `--deadline`. The push slots 23, 02 and 05 push S on a new-red night when that evidence accepts S (label `push slot N (reverify)`), a plain fast-forward through the push lease. A fix loop that cannot start claude writes `nightly RED stage=nightly-fix claude-blocked: ... OWNER DECISION (claude-env)`.

**Ahead-200 push trigger (owner 2026-12-15).** `slo:check` counts `origin/main..main` (stage `ahead`, `tools/ci/slo-ahead.ts`): warn at 150 commits, breach at 200. At the breach `coord:tick` starts an on-demand PC `gate:commit` (`pc:gate submit --force`, high priority, never doubles a pending job) and the important-tier e2e (`nightly:submit`, skipped while one is pending) without waiting for the 23:00 slot; reds go through the verify-fix loop and the push is `pnpm push:main` as soon as the evidence is green (green gate:commit, or a nightly pass or known-red-only on an ancestor of main). No hand push, no force, never the Mac.

The hourly PC gate is always submitted `--priority high` (ahead of queued builder `gate:fast` jobs in `cpu-short`, behind running jobs and jobs queued 30 min or more; no server change, builder jobs stay normal). An hourly slot that ends with no pass or red verdict is a miss ([SLO](#slo)).

The hourly `gate:fast` lane is retired: per-merge `gate:fast` makes it redundant. Quiet window 22:30-07:00: the nightly owns the PC.

PC load rules (4060 load plan T1-T5): builders send no PC unit work (`gate:fast` in a linked worktree stays on the Mac; `check:builder` goes to the PC only for risk rows); the hourly gate is the reserved path (RAM floor wait before it takes the unit lane lock, a pending marker that keeps other unit jobs off the lane, job key from the git tree so an unchanged tree dedupes); short e2e goes through the cpu-short queue by default (`TTE_E2E_VIA_QUEUE=0` for the direct path); the job server dedupes by `# tte-key:`, reuses a green of the same key for 12 h (`TTE_JOBS_REUSE_H`) and reaps non-top jobs queued over 3 h (`TTE_JOBS_STALE_QUEUED_H`). Details: [.claude/rules/gpu-pc.md](../.claude/rules/gpu-pc.md).

## SLO (canonical)
<a id="slo"></a>

Each stage below has a cadence from the table above and a miss count. `pnpm slo:check` counts the misses and writes `slo-status.json`. One miss is a warn, two is a breach, three is an escalate. A cadence slot that ends with no verdict is a miss. The numbers live in `tools/ci/slo.json`; a test pins this table to that file.

| Stage | Cadence | Served by | Owner | 1 missed | 2 missed | 3 missed | Next command |
|---|---|---|---|---|---|---|---|
| gate | Hourly, 07:00-22:30, only if main changed | pc-gate tick (launchd) submits gate:commit on main; a pass or red verdict finished inside the slot serves it | coordinator | warn | breach | escalate | `pnpm pc:gate status` |
| nightly | 23:00 | nightly e2e submit + collect; must be collected by 07:00, and by day a pending job older than maxRunH is a miss | coordinator | warn | breach | escalate | `pnpm nightly:status` |
| push | 23:00, 02:00, 05:00 | nightly push job; pnpm nightly:diagnose exit 20 or 21 means the night is not pushed | coordinator | warn | breach | escalate | `pnpm nightly:diagnose` |
| deploy | Every push | ci.yml deploy run of the commit on origin/main; breach when the newest one did not succeed, is unfinished after deployStuckMin, or is absent deployMissingMin after the push; unreadable is a warn | coordinator | warn | breach | escalate | `env -u GITHUB_TOKEN gh run list --workflow ci.yml --limit 5` |
| merge | Every merge | merge:queue; a merge lock held longer than mergeLockMin is stuck | coordinator | warn | breach | escalate | `pnpm coord:show` |
| lanes | Hourly, 07:00-22:30, only if main changed | PC job-server lanes (status unknown until the lane snapshot exists) | coordinator | warn | breach | escalate | `pnpm pc:probe` |
| rest | Sunday 10:00 | weekly rest-tier e2e submit + 14:00 collect (own status dir tte-gate/rest); no pass or red status started since the slot by slot + restWaitH is a miss | coordinator | warn | breach | escalate | `pnpm nightly:install --check` |
| detect | Every 5 min | pnpm detect:tick (red detector) writes tte-gate/detect-runs.json; no file, or a newest run older than 2x its 300 s interval, is a breach (a silent detector is itself a red) | coordinator | warn | breach | escalate | `pnpm detect:tick` |

`pnpm coord:tick`: one-command tick summary; prints `pool STARVED: N candidates; run rule 8 ...` and exits 23 when `pool:check --next` shows 2 or fewer candidates (diagnose uses 20-22, slo 30-32).

The `deploy` stage does not count slots: a failed, stuck or missing deploy is a breach at once, and a state that cannot be read (gh, network, push time) is a warn. It only reports. Its ack holds for the acked commit only.

How to ack: after you act on a finding, run `pnpm slo:check --ack <stage> "<what you did>"`. The ack covers the current missed count only. A higher count un-acks it.

## Switches (one per day, in this order)

| Order | Switch file | Turns on |
|---|---|---|
| 1 | `.claude/always5-metrics.on` | Baseline metrics sampler (launchd, every 300 s). The sampler as built gates on its launchd job; the file is the agreed switch for the rollout, unload the plist to stop it |
| 2 | `.claude/pc-gate.on` | The hourly `gate:commit` on the tip of local main (only if main changed), run on the PC |
| 3 | `.claude/optimistic-merge.on` | `merge:queue` runs a cheap check instead of `gate:fast` for safe diffs, then (warn only, 60 s cap) re-runs the tests/repo files added or changed by the last `MQ_RECENT_MERGES` (default 10) merges, so a later merge breaking an earlier merge's test shows as a `WARN recent merged tests red` line naming file and test |
| 4 | `.claude/agent-pool.on` | Stop hook keeps slots + 5 builders alive (7 at 2 cpu slots); `pool:check` claims |
| 5 | `.claude/red-main.on` | Daytime red-main fixer `redmain:fix` |
| - | `.claude/no-laptop-gates.on` | No checks on the laptop (owner 2026-11-29, until the 4060 offload lands): `merge:queue` skips its post-merge depcruise and eslint but still runs `tsc -b` (typecheck; a failure reverts the merge with exit 7 and prints the first 10 error lines; added 2026-11-30 after three test-file type errors reached main) and keeps the conflict-marker scan, the invalid-JSON refusal (exit 10: a changed `tools/ci/*.json` or `tests/fixtures/**/*.json` that does not `JSON.parse` resets main), the deleted-tests refusal and the done-twin refusal (exit 18: the diff adds `ideas/brainstorm|in-progress/<slug>.md` while `ideas/done/<slug>.md` exists); `pool:launch` briefs tell builders to run only touched unit tests, eslint and tsc on touched files, never `gate:fast`, `gate:commit` or `check:builder`; they run `pnpm check:pc` instead. Only the PC runs checks. The coordinator creates the file; delete it to restore the cheap check |

Enable one step per day and compare the metrics before the next. Rollback rule: if nights pushed drops below 5 of 7, or Mac load median
rises, remove the newest switch first. Removing a file takes effect on the next call.

## What is built

- **Metrics** (`tools/ci/always5-metrics.ts`, `pnpm always5:metrics [sample|report]`): appends `{t, load1, worktrees, mainRed}` to
  `<git common dir>/tte-gate/always5-metrics.jsonl`; `report` prints median and p95 load and red minutes. Writes only under `tte-gate/`.
- **Mac load caps** (`tools/ci/cpu-slot.ts`, `gate-cache.ts`, `check-builder.ts`): heavy checks take one of `TTE_CPU_SLOTS` (default 2, or 3 when the env is unset and load1 < 20) locks
  and wait while load is above the cap (wait timeout exit 75); `pnpm check:builder` is the builder-only targeted check (vitest related,
  `tsc -b`, `pnpm depcruise` when a `src/**/*.ts` file changed, eslint of changed files); risky paths get the same cheap check (the nightly `gate:commit` is the full check). `gate:fast` and `check:builder` skip on a stamp for an
  unchanged tree.
- **PC gate** (`tools/ci/pc-gate.ts`, `pc-gate-logic.ts`, `pnpm pc:gate [tick|status|submit --force]`): `tick` collects a finished job,
  expires a stale one, and submits `gate:commit` on local main when the sha is new (canonical cadence: at most hourly, see the Cadence section; the hourly `gate:fast` lane is retired). It is the unit lane on `cpu-short` via the job
  server (`pnpm gpu:*`), no Mac fallback, and only cancels its own job id. Quiet 22:30-07:00 (the nightly owns the PC). Status:
  `<git common dir>/tte-gate/pc-gate-status.json` plus a history file. The first red verdict **freezes** main (`freezeFor` in `tools/ci/pc-gate-logic.ts`: any red verdict freezes at once, no age or failing-file threshold); a pass clears it, and a freeze blocks the 02:00 push. A pending job whose sha is no longer main is superseded (cancelled, fresh run on main in
  the same tick) after 30 min (`SUPERSEDE_PENDING_MS`) only if it is still queued behind other jobs; the tick polls first, collects a
  finished job and leaves an executing one alone until it has run 45 min (`RUNNING_CANCEL_MS`); past that a superseded or stale running job may be cancelled too, and at 60 min (`STALE_PENDING_MS`) any pending job is cancelled. Supersede runs inside
  the 22:30-07:00 window too (a pending job is always collected or expired), but the fresh submit on main waits for 07:00. An age-based
  freeze is lifted while a fresh run on a newer sha is in flight; a verdict clears or re-sets it, and a not-run or unreachable result
  re-freezes it (no verdict, no unfrozen main).
  **Unverified merges** (`tools/ci/repo-unverified.ts`): a merge that `merge:queue` kept without a `tests/repo` verdict is one file named by its
  sha in `<git common dir>/tte-gate/repo-unverified/`. While such a merge is on main, `tick` submits `gate:commit` even inside the once-per-clock-hour
  limit and the 30 min gap; the other rules (opt-in, night window, pending nightly, one pending job, sha already tested, collect-only at load1 28 or
  more) still apply. Only a PC gate pass on the merge or a descendant removes the record; a red does not. `pc:gate status` prints one line while a
  record is open.
  **Notification queue** (`pc-gate-notify.ts`): each tick appends one line to `$HOME/claudetmp/pc-gate-notify.log` (override `TTE_GATE_NOTIFY_FILE`)
  per state change, deduped on state+sha+stage: `<ISO time> pc-gate RED sha=<sha> stage=<stage> <first failing file:line> log=<path>` (also
  for not-run exits 93/94/97/125 and unreachable; one line, no embedded newlines), `pc-gate GREEN sha=<sha>` on recovery, and
  a `pc-gate HEARTBEAT ... state=<state>` line every `HEARTBEAT_MIN` (4 h) in every state, so a missing heartbeat means a dead tick; the coordinator watches the file with a Monitor. No host, IP or URL in a line. A launchd template exists (`tools/ci/launchd/dev.tte.pc-gate.plist.tmpl`), `tools/dev/pc-setup.sh` prepares the PC.
- **Optimistic merge** (`tools/ci/merge-queue.ts`, `merge-queue-pure.ts`, `risk-paths.ts`): see below.
- **Agent pool** (`.claude/hooks/stop-agent-pool.sh`, `tools/ci/pool-check.ts`, `tools/ci/coord-state.ts`): the Stop hook blocks a turn once
  when fewer than the pool target (`TTE_POOL_TARGET`, else the one-integer gitignored file .claude/agent-pool.target (clamped to 20), default `poolTarget(TTE_CPU_SLOTS)` = slots + 5, so 7 at 2 slots, max 20) of this session's agents are active, unless load is 28 or more or the battery is at or below 20 % (any power source).
  `pnpm pool:check <slug> [--files ..] [--shared ..] [--sim yes|no] [--probe sym,..] [--claim]` is the pre-launch check (run `--claim` with run_in_background; a final exit 19 means no claim recorded); exit codes
  (pinned by `tests/repo/optimistic-ci-doc-exit-codes.test.ts`):

  | Exit | Meaning |
  |---|---|
  | 0 | launchable |
  | 10 | already done (ideas/done file, Merge commit, probe symbol, or a done idea) |
  | 11 | a shared file is claimed by another slug |
  | 12 | the single sim claim is held |
  | 13 | `--claim` with no idea file on main or in the worktree (ghost claim); `--scaffold-idea "<title>"` writes `ideas/brainstorm/<slug>.md` instead and claims on |
  | 14 | `--claim` of a sim-blocked idea (or sim brief) while the sim hold is on |
  | 15 | `--disk`: under 20 GB free, launch at most one builder |
  | 16 | `--sim no --claim` whose `--files` are sim paths |
  | 17 | `--claim` of an owner/soak/verify-only gated idea (waits, not done) |
  | 18 | `--battery`, or `--claim`: battery at or below 20 % |
  | 19 | `--claim` refused by launch pacing; retry after the printed time |
  | 25 | `--claim` from a clean worktree whose base is a strict ancestor of main and more than the merge queue's stale-base limit behind: run `git reset --hard main` (with own commits or edits it only warns) |
  | 20 | the idea is blocked by an undone `blocked-by` dependency (`EXIT_BLOCKED_BY`, `pool-check-deps.ts`) |
  | 22 | `--next` hides and `--claim` refuses an idea whose only remaining step is a gate that is already running (`EXIT_GATE_RUNNING`, `pool-check-running-gate.ts`) |
  | 23 | `--claim --files`: the files overlap a running claim held by another slug |
  | 24 | `--claim`: the claim lock stayed busy (`EXIT_CLAIM_LOCK_BUSY`, `pool-claim-lock.ts`); retry |

  Claims live in `<git common dir>/tte-locks/claims/`, expire
  after 6 h and are released by `merge:queue`. Builders run `pool:check <slug> --claim --wait` with run_in_background or `sh tools/ci/wait-until.sh` (foreground Bash times out at 120 s; a final exit 19 means no claim recorded) BEFORE moving the idea to `ideas/done`
  (after that it exits 10 and records no claim); ideas in `ideas/brainstorm` use `status: idea`. `pnpm coord:show` prints `queue.md`, `live.md`, `ready.md` (in `tte-gate/coord/`, one writer
  each) and the PC gate status; the SessionStart hook prints it. It first drops a `resolve-<branch>` row (and its note) from `ready.md`
  when the branch is gone or main lacks none of its commits; at most 10 `git cherry` checks a run, a git failure keeps the row, and no
  branch is deleted (`tools/ci/coord-ready-notes.ts`).
- **Red-main fixer** (`tools/ci/redmain-state.ts`, `redmain-bisect.ts`, `redmain-fix.ts`, `redmain-fix-logic.ts`,
  `pnpm redmain:fix [tick|status] [--dry-run]`): reads the PC verdict, decides none, bisect, fix, revert or needs-human (known red and
  not-run do nothing; revert-of-revert refused; the never-revert fence gives needs-human), finds the culprit (flake guard, cheap blame, then
  first-parent bisect in a throwaway worktree), runs one bounded sandboxed `claude -p` round only 07:00-22:00, guards the diff, re-probes
  the failing files, runs `gate:fast` and lands through the merge lock. It edits only `src/` minus `src/core`, and `tests/e2e`; never
  `tools/`, `tests/repo`, `known-red.json` or `src/core`; refuses added skips, `.only`, `it.fails` and deleted expects; 3 rounds then
  needs-human; **never pushes**. Exit 0 ok, 6 locked, 10 needs-human, 11 stopped or not run, 2 usage.

## Optimistic merge

`merge:queue` safety (2026-11-28): when the post-merge check fails, the failing step is re-run on the pre-merge parent (persistent worktree, reset per use, mq-reuse-merge-worktree-1223
in `.scratch/merge-queue-parent`). Passes there: the merge introduced the red, so it is undone with `git reset --hard <pre>` (only if HEAD is
still that merge; local, unpushed), `merge:queue: reverted; new red: <step>` is printed with the output tail, and the exit code is **7**.
Fails there too: the merge stays and the message says pre-existing. Repo-test guard (2026-12-17, four cross-test reds landed that day):
when the cheap check is green and the diff touches `tests/`, `docs/`, `ideas/`, `tools/ci` or `src/**/*.test.ts`, `merge:queue` also runs
`vitest run --project repo --reporter=json`; on a failure it runs the same project on the pre-merge parent and resets main with exit **21**
(`EXIT_NEW_REPO_RED`) only for tests that fail after the merge but not on the parent (environmental reds stay warn-only). That run is skipped, with one `tests/repo skipped:` line naming sha, tree and time, when the merge commit's git tree already passed the full `gate:commit` on the PC (`tools/ci/merge-queue-pc-pass.ts`): a `gate-commit`, `pc`, `ok`, `full` row of `tte-gate/evidence.jsonl`, or a PC pass in the branch worktree's `.scratch/check-builder-result.json`. A different tree, a red on that tree, a Mac or partial run, or a missing or unreadable record runs the tests. A whole-project run is capped at 900 s and retried once on timeout (worst case 30 min, plus the failing-file reruns); two timeouts keep the merge, log `UNVERIFIED repo tests: merge <sha> <subject> ...` and leave the same note in the coordinator's ready.md (`coord:show`). When load1 is 28 or more (`CHEAP_CHECK_LOAD_CAP`) after the first timeout there is no retry: one timeout keeps the merge the same way. Every unverified merge is also recorded for the PC gate (see **PC gate**). If every conflicted path is under `ideas/`, the bodies are unioned
(one front matter, `status:` matching the folder) and the merge continues; any other conflict still aborts (exit 4).

Restarting the serial merge runner (`tools/ci/mq-runner.ts`): `sh tools/ci/mq-runner-stop.sh` touches `<mqDir>/mq-runner.stop`; the runner checks it at the top of a pass (never mid-merge), deletes it, logs `mq: runner stopped by stop file` and exits 0, so no in-flight merge loses its `mq: <branch> rc=N` line (SIGTERM is ignored during a merge).

`pnpm merge:queue [--keep-worktree] [--fix] [--allow-stale] [--timeout <sec>] <branch> "<subject>"` always takes the merge lock (a second merge is refused),
merges `--no-ff`, greps for conflict markers, and never pushes. With `.claude/optimistic-merge.on` the post-merge check is `typecheck`, `depcruise` and eslint
of the changed files instead of `gate:fast`, for every merge: risky paths, `--fix` and PC-freeze merges included (owner 2026-11-28: gate:fast under load held the merge lock for minutes and starved branches). Without the switch it runs the full `gate:fast`. The PC gate and the nightly `gate:commit` on main are the proof
for what the cheap check skipped.

**Chain of finished branches** (`tools/ci/auto-queue-chain.ts`, `pnpm queue:chain [--out <file>] [--skip <chain-or-queue-file>]...`): writes a
chain script for the `wt-*` branches with commits not on main, dropping merged branches and names already in the given files. The chain's `m`
retries `merge:queue` only on exit 6 (merge lock held) and stops on any other failure. The script never merges; run the written file yourself.

## Risk paths: gate:commit in the worktree, cheap check on merge

`tools/ci/risk-paths.ts` classifies the diff. `src/core`, goldens and fixtures, balance baselines, sim data, vitest, eslint, tsconfig and
depcruise config, net and replay code, SIM_VERSION, `tools/ci`, `.github`, `.claude`, `package.json` and the lockfile are risky: run `gate:commit` in the worktree before `merge:queue`, and the merge
runs only the cheap check (the risk lane is information in the merge output; owner 2026-11-28). Core determinism, golden replays and the REPO-MAP pin keep running per risky merge and hourly on the PC.

## Commands

| Command | Use |
|---|---|
| `pnpm pc:gate [tick\|status\|submit --force]` | PC periodic gate |
| `pnpm pool:check <slug> ...` | pre-launch check and claims |
| `pnpm coord:show` | coordinator state and PC gate status |
| `pnpm redmain:fix [tick\|status] [--dry-run]` | red-main fixer |
| `pnpm merge:queue ...` | serial merge, optimistic mode when on |
| `pnpm check:pc [--base <ref>]` | builder targeted check on the PC unit lane (default for builders; PC only, exit 94 when the PC is down; live-verified 2026-11-30, `firstFailure` parsed tsc and vitest reds) |
| `pnpm check:builder` | Mac fallback/legacy targeted check under the cpu slot; PC only for risk-row diffs (builders send no PC unit work, 4060 load plan T1; `tools/ci/check-builder-route.ts`); its PC path stays the full `gate:commit` on committed trees (decision 2026-11-30: not rerouted to `check:pc`, which also covers dirty trees); risk rows first run mq-add's own `tests/repo` guards, exit 88 on a red, nothing submitted; exit 95 is `PC busy, nothing was tested` (the job gave up waiting for the PC, not a red test; `--pc-only` retries once) |
| `pnpm always5:metrics [sample\|report]` | metrics |

## Merge runner: one start path (tools/ci/mq-runner.sh)

The only supported serial merge runner is `tools/ci/mq-runner.sh` (launcher for `tools/ci/mq-runner.ts`: `--fix` rows first, passes `--fix` to `merge:queue`, single-instance lock `~/claudetmp/mq-runner.lock`). It runs as LaunchAgent `dev.tte.mq-runner` (RunAtLoad, KeepAlive), installed by `pnpm nightly:install --mq-runner-only`. Never start `~/claudetmp/mq-runner.sh` or any other copy: the old claudetmp loop calls `merge:queue` with branch and subject only, so a `--fix` row is held by the PC-gate freeze (rc 13) and the loop retries the head row every 120 s, which starves every fix row behind it (measured 2026-12-23). `pnpm slo:check` reports `launchd: dev.tte.mq-runner not loaded` while the LaunchAgent is missing.

One-time switch (coordinator only, between rows, so no merge is mid-flight):

1. `tail -n 5 ~/claudetmp/mq-runner.log` and `corepack pnpm exec tsx tools/ci/pgrep-capped.ts merge-queue` (pid plus the first 120 characters per process; never a bare `pgrep -fl`, a vitest line is 31 KB): confirm the last row finished and no `merge:queue` child is running.
2. Stop the old runner process (`pgrep -fl mq-runner.sh`, then `kill <pid>` of that one pid only). The old loop holds no lock, so two runners would race if both ran.
3. `corepack pnpm nightly:install --mq-runner-only`, then `corepack pnpm nightly:install --check --mq-runner-only` (expects no RED line) and `launchctl list | grep dev.tte.mq-runner`.
4. `tail -f ~/claudetmp/mq-runner.log`: the next `mq: <branch> start` line proves the new runner took over; a second copy exits 75 on the lock.

## Fresh coordinator session daily

Start a fresh coordinator session once a day, suggested at 07:00 after the night. A long-lived session pays for compaction summaries that re-inject big skill bodies on every later turn. State lives in files, not in the session, so the new session runs `pnpm coord:tick` and `pnpm coord:show` and resumes from them. It also runs `pnpm slo:check` and acts on any warn, breach or escalate ([SLO](#slo)). Avoid invoking big skills inside the coordinator; delegate them to builder or planner agents.

## Known gaps

- `pnpm pool:check --next`, `--report` and `pnpm pool:log` are built.
- `pc:gate` has run live against the PC: the canary passed and a job is submitted for each new main sha.
- The switch files `agent-pool`, `always5-metrics`, `pc-gate`, `optimistic-merge` and `red-main` (`.claude/*.on`) exist on the owner's Mac. Optimistic merge is in use; its cheap check is typecheck + depcruise + eslint of changed files.
- The launchd plist for metrics is NOT installed (removed at the owner's request because of macOS background-activity banners). `dev.tte.pc-gate-tick` (`PC_GATE_JOB`, every 300 s) is installed and runs `pc:gate tick`; `dev.tte.redmain-fix-tick` (`REDMAIN_JOB` in `tools/ci/nightly-install.ts`, every 600 s) runs one `redmain:fix tick` pass and is installed by `pnpm nightly:install` (the coordinator runs the installer). The nightly jobs are installed.
- The `always5-metrics.on` switch is not read by the sampler yet.
- `redmain:fix` runs live: `dev.tte.redmain-fix-tick` (`REDMAIN_JOB`) calls `redmain:fix tick` every 600 s. The pass is a no-op without `.claude/red-main.on`, outside the local 07:00-22:00 window (`inFixerWindow`), or when main is not red; `--dry-run` only prints the argv and prompt.
- Review loop is capped: fix only Blockers and Majors, Minors and nits go into one idea file per branch, a fix gets a regression-only check, at most 2 review rounds per branch, and a "NOT a full gate:commit" (cpu-fallback) result never counts as the full check; the hourly PC `gate:commit` is the full check (coordinator-loop rule 9).
- Stale target (`tools/ci/nightly-push.ts`, owner idea process-nightly-tests-stale-pc-green): when `gate:commit` fails on the tested sha (an old PC green) while main's tip is ahead, the push records `stale-target: ... (<lint rule> in <file>)` in the blockers and retries ONCE on the tip with `gate:fast`; only a passing tip is pushed (never an untested sha). If the tip fails too, the blocker names both failing rules instead of the generic text.
- The 02:00 push status carries a `pcGate` note (`tools/ci/nightly-pc-gate.ts`: PC gate verdict for the pushed sha next to the Mac `gate:commit` result, labelled e.g. `pc-only-red` or `mac-only-red`); it is a note only and changes no push or block decision.
- Guarded re-run (`tools/ci/nightly-case-a.ts`, owner sign-off 2026-12-01): when the 23:00 Mac precheck `gate:commit` is red but the PC gate passed that exact sha (state green at it, or `lastGreenSha`), the 02:00 push may re-run `gate:commit` ONCE on the Mac after a clean install (marker `tte-gate/nightly-case-a-rerun.json`); the push still needs that re-run green. Any other case keeps the rule that a red precheck is final.
- Handoff dir: `.claude/hooks/stop-agent-pool.sh` appends the ESCALATE stuck note to the newest `*.md` in `$TTE_HANDOFF_DIR` (default `$HOME/claudetmp/handoff`). The default stays outside the repo on purpose (decided 2026-11-30): handoff files are per-session runtime data written by the coordinator, they must outlive worktrees (which the disk guard removes) and must not be committed. Set `TTE_HANDOFF_DIR` to override; with no file there the hook writes nothing.
- Resubmit a builder worktree's PC gate: run `sh tools/ci/resubmit-gate.sh <worktree>` (log `.scratch/resubmit.log`; retries once on exit 75), guarded by `tests/repo/resubmit-gate.test.ts`.
