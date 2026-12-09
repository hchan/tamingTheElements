---
status: done
added: 2026-11-23
priority: medium
---

# Dev-loop efficiency, 2026-11-23 (planner dry run; nothing built)

Labels: (M) = measurement, (E) = estimate, (I) = inference from evidence. Flags: **auto-buildable** = 3 files or fewer, none in src/core, goldens, balance, gate logic, test selection or the nightly pipeline; otherwise **list only**. `.claude/` files are instructions: the coordinator edits them itself, not a builder.

## Evidence

- Agent worktrees fork from `origin/main`, not local main (M). On 11-21, agents a93cc886 and af1799fc (first commits 20:08 and 20:29) both forked at bb9274e6, which was origin/main (pushed 10:48). Local main at 19:50 was 1d1ed3c7, 109 first-parent merges ahead. Today origin/main is 79fee6cd (11-22 11:27) and local main is 112 commits ahead (M).
- The nightly did not push after either of the last 2 green full runs (M, ~/Library/Logs/dev.tte.nightly-e2e-collect.log):
  - 11-22, bc5e3e3: "working tree on main is not clean" and "main moved since the full run".
  - 11-23, 2b96ad1: "gate:commit failed on the tested commit". The log does not say which step failed: tools/ci/nightly-push.ts:148-151 checks only exit codes and drops all output (M).
- Both runs report exactly "3h00m" (487 and 501 tests). That looks like the fixed submit-to-collect window, not the run time (I).
- gate:commit took 88 s (M, gate-commit-sim108.log); the core+repo test step was 74.6 s of that. Vitest's own estimate: "~6.52s faster with isolate: false". test:changed takes 60-76 s, the same as the full suite, so `--changed` selects nearly all tests.
- gate-fast.ts runs lint, tsc, depcruise, vitest dom and vitest core+repo all at once (Promise.all). Both vitest pools use their default worker counts.
- mp-todo.md:
  - "REPO-MAP lines owed" appears 6 times in 24 h.
  - gate:fast was deferred for load 4 times on 11-22 (load 166, 43, 23, 16.7).
- tools/ci/e2e-durations.json was recorded on 11-19 from the 11-18 run and is stale. hero-portrait-shot.spec.ts took ~950 s and responsive.spec.ts 157 s (M, stale).
- Four rules files have no `paths:` scoping, so every agent loads them: art-efficiency, art-autonomy, multiplayer-loop, agent-pool. gpu-pc, hero-art, player-facing-text and sim-core are already scoped (M).

## Ranked items

1. **Builders start from local main.** Add a step 0 to every builder brief and to `.claude/agents/wp-implementer.md`: `git merge --ff-only main && git merge-base --is-ancestor main HEAD || stop`. At merge time, the coordinator rejects a branch whose fork point is older than main at launch.
   - Size S. Risk low.
   - Saving: 2 wasted builds today (M). Also fewer merge conflicts (E).
   - Files: wp-implementer.md, the brief template.
   - **auto-buildable** (coordinator edit).
2. **Get the nightly push working again.**
   - Finding (M): nightly-push.ts:148-151 runs `git worktree add --detach`, then `pnpm install --frozen-lockfile --prefer-offline`, then `pnpm gate:commit` in a throwaway worktree under `.scratch/`. It chains them with `&&`, checks only the exit codes and drops stdout/stderr, so a failure in any of the three is reported as "gate:commit failed".
   - Timing: the decision came 108 s after the collect line (09:00:11 to 09:01:59 UTC, M). A warm gate:commit alone takes 88 s and the cap is GATE_TIMEOUT_MS = 90 min (nightly-fix-logic.ts:9), so this was an early failure in install or an early gate step, not a timeout (I).
   - Now, no code: run the same three commands in a new throwaway detached worktree at 2b96ad13 and read the first red. Do not reuse `.scratch/nightly-wt` (a detached checkout at 2b96ad13 that the submit job probably owns, I). gate:commit is green on main after SIM 108 (mp-todo line 81), so if the cause is in the fresh-worktree setup, tonight fails the same way. Keep the main checkout clean at 09:00 UTC (clean() at line 157).
   - Pipeline fix: log the failing step and its last 40 lines to the collect log and tte-gate/nightly-push-status.json, and keep the gate worktree when it is red.
   - Size S (repro now; pipeline fix about 1 file plus its test). Risk low.
   - Saving: 0 of the last 2 green nights pushed (M), and every agent's base gets one day staler each night it fails.
   - Files: tools/ci/nightly-push.ts and its test.
   - **list only** (pipeline part).
3. **gate:fast always runs the tree-wide pin tests.** Run the fs-reading tests every time (REPO-MAP pin, size, ideas-queue), or the whole repo project if it takes only seconds (measure first). `--changed` never selects them when a file is added.
   - Size S. Risk low (adds seconds).
   - Files: tools/ci/gate-fast.ts and its test.
   - **list only** (gate logic / test selection).
4. **One gate at a time per machine.**
   - Add a CPU slot that works like tools/ci/browser-slot.ts, and set vitest `--maxWorkers` from the load average.
   - The cause of load 166 is likely 3-5 agents each starting 2 vitest pools plus tsc (I).
   - Size M. Risk low-medium.
   - Files: gate-fast.ts, gate.ts, new cpu-slot.ts.
   - **list only**.
5. **hero-artist: the art-director is the gate.** `.claude/agents/hero-artist.md` lines 3 and 8 still require the owner to approve a contact sheet in chat, which contradicts art-autonomy.md rule 1. Also check the "owner-local contact sheet" wording at hero-art.md:9.
   - Size S. Risk low.
   - Saving: 1 stalled run today (M).
   - **auto-buildable** (coordinator edit).
6. **Prune merged worktrees.** Remove the 77 SAFE unlocked worktrees out of 162 (M, triage), then `git branch -d`.
   - Size S. Risk medium: `.scratch/` is gitignored, so a "clean" worktree can still hold reports that mp-todo.md cites, for example agent-a102ec72 (r24sheet) and agent-a0e306b9 (kindrel-v101.md). Tar each `.scratch/` to ~/claudetmp first. Never touch DIRTY, AHEAD or LOCKED worktrees.
   - Optional: tools/dev/prune-worktrees.ts with `--dry-run` as the default (plus a test; REPO-MAP line by the coordinator).
   - **auto-buildable**.
7. **Sim/AI plans name a cheap probe and a stop rule before any build.** For example, a mods-only tournament with few seeds, using the footsie probe d329e783, and a stop after 2 rounds.
   - Size S. Risk low.
   - Saving: about 3.5 h of the single sim lane (E).
   - Files: the planner brief template, small-planner.md.
   - **auto-buildable**.
8. **Brief preflight.** Run `ls` on every input path before launching a builder. Handoffs between sessions use absolute paths.
   - Size S. Risk none. Process only.
9. **Quiet-agent check in one call.** List agent output files whose `stat -L` mtime is more than 15 min old.
   - Size S. Risk low. Output paths not yet checked.
   - **auto-buildable** (1 script + test).
10. **Delete phone-only e2e cases** (owner order 2026-11-19).
    - responsive.spec.ts takes 157 s per night (M, stale) and caused 8 of the 10 failures on 11-21. I saw only a 1280x720 literal in it, so confirm the phone cases first.
    - Size S. Risk low.
    - **auto-buildable** once confirmed phone-only; otherwise list only.

## Wasted agent runs and how to prevent each

- Nykra anim tune a646a8a8 (03:40) forked from origin/main without the quadruped rig 31f9549e1 (03:07). It conflicted wholesale and was redone at 04:44. Prevention: item 1.
- Hurl Rock impact ae16517b had the same stale base and missed quarrak-hit-fx (`hurlhit`), so it would have stacked a second impact. Redone at 04:25. Prevention: item 1, plus the brief names the existing hook to tune.
- Ouroth lesson rows acf16e39 was reverted because its test pinned an old line. Probably the same stale base (I, not verified). Prevention: item 1.
- Footsies item 3 took 3 rounds plus variants A and B, all out of band, and was parked. Prevention: item 7.
- Rig builder a7d7fc45 found no inputs: they were in the art worktree's `.scratch`, not main's. Prevention: item 8.
- A hero-artist run demanded the owner's approval. Prevention: item 5.
- Planners sat idle for more than 30 min. Prevention: item 9.
- The b04 triage made only 4 tool calls and marked items DONE from commit-message keywords. Prevention: require one code or test reference for each DONE.
- Two green 3 h nightly runs produced no push. Prevention: items 2 and 3.

## Items only to list

- Nightly: auto-close a needs-human report once a later full run is green. The 11-21 report is still the last fix entry after 2 green nights. Files: tools/ci/nightly-fix.ts, nightly-status.ts.
- Nightly: refresh e2e-durations.json after each green run and record the real PC run time before any nightly speed work.
- Vitest `isolate: false` for core: about 6.5 s per full run (vitest's estimate). Risk: module state can leak between test files.
- Slow-tier tests: rank files once with the JSON reporter. gate:fast skips the golden/tournament tier unless sim files change, and the nightly keeps it. Files: tools/ci/test-tiers.json, gate-fast.ts. Size M.
- hero-portrait-shot.spec.ts (~15.5 min, M, stale): move the frame-name and height checks to a repo test over the sheet JSON and keep one browser case. Size M. It changes coverage.
- Run full-roster tournaments (4416 matches; Mac load 43 on 11-22) on the PC through `pnpm gpu:submit`. Files: offload-routes.json, tools/gpu-queue/. Size M.
- Per-agent tokens: add `paths:` scoping to art-efficiency.md and art-autonomy.md (about 2k tokens per agent, E), and move dated rulings out of CLAUDE.md into docs (about 1-1.5k tokens, E). These are owner instructions.
- If the harness offers a worktree-creation hook or base setting, have it fast-forward new agent worktrees to local main (configuration, owner).

## Top 5

1. Step 0 fast-forward to local main (item 1).
2. Reproduce the 2b96ad1 push-gate red in a fresh worktree, and make nightly-push.ts log the failing step (item 2).
3. Pin tests in gate:fast (item 3).
4. Machine-wide gate slot (item 4).
5. hero-artist approval fix (item 5).

## Plan (scoped 2026-11-28, not built)

Re-checked against main on 2026-11-28. Already shipped since this note: item 2 pipeline part (nightly-push.ts now records a gate tail and the precheck result), item 4 (tools/ci/cpu-slot.ts), item 5 (hero-artist.md defers to the art-director), item 6 (tools/dev/worktree-prune.ts, `pnpm worktree:prune`), and `paths:` scoping on art-efficiency.md and art-autonomy.md.

Remaining, and why no builder slice was taken (each needs a shared file, a coordinator-owned `.claude/` file, or gate/test-selection logic):

1. Step 0 fast-forward to local main in `.claude/agents/wp-implementer.md` and the brief template, plus a merge-queue check that the branch fork point is not older than main at launch. `.claude/` edit by the coordinator; the merge-queue check is `tools/ci/merge-queue*.ts` (merge logic, list only).
2. gate:fast always runs the tree-wide pin tests (REPO-MAP pin, size, ideas-queue): tools/ci/gate-fast.ts plus test. Measure the repo project time first; if under about 10 s, run it whole. Gate logic, so coordinator-approved.
3. Item 7 (cheap probe and stop rule in small-planner.md) and item 8 (brief preflight with `ls` of inputs): `.claude/` text edits by the coordinator.
4. Item 9 quiet-agent script: new tools/dev file needs a REPO-MAP line (shared file), and agent output paths are unverified. Build when REPO-MAP is free.
5. Item 10: confirm responsive.spec.ts cases are phone-only (owner order 2026-11-19), then delete them.
6. List-only leftovers: refresh e2e-durations.json after green runs, auto-close needs-human nightly reports after a later green run, vitest `isolate: false` for core, slow-tier ranking.

Progress 2026-11-28: moved back to brainstorm; planner dry run only, nothing built and no active branch.

Progress (2026-11-28, ideas hygiene): d162b902b merged the efficiency plan only. Remains: the numbered Remaining items in the Plan section.

Progress 2026-12-01 (efficiency-2026-11-23 builder, nothing built): item 9 done (tools/dev/quiet-agents.ts, `pnpm agents:quiet`, tests/repo/quiet-agents.test.ts; commits 3025445f7, 942c3ed49). Item 10 not confirmable as phone-only: tests/e2e/responsive.spec.ts already uses desktop viewports (800x600 and 1280x720, phone smoke retired), so deleting cases would drop desktop coverage; list only. Items 1, 7, 8 are `.claude/` text edits owned by the coordinator, not builder work. Idea stays in brainstorm.

## Review against main, 2026-12-08 (ideas-only, nothing built)

Status and evidence per item. DONE cites a code or test file.

1. **Builders start from local main: DONE (builder side), merge side DONE.** `.claude/agents/wp-implementer.md` step 1 runs `git checkout -B <branch> main`, `base:check --fix` and `git merge main`; pinned by `tests/repo/builder-step0-checkout-first.test.ts`, `tests/repo/base-check.test.ts` (tools/ci/base-check.ts). The merge-queue refuses a stale fork: `MAX_FORK_BEHIND = 20` in `tools/ci/merge-queue-pure.ts`, tests `tests/repo/mq-add-fork-precheck.test.ts`, `tests/repo/merge-queue-safety.test.ts`. Owed to the coordinator: only the brief-template step 0 wording, if the template is not already carrying it.
2. **Nightly push log: DONE.** `tools/ci/nightly-push.ts` records `gateTail` (`GATE_TAIL_LINES = 40`) and the precheck result; tests `tests/repo/nightly-push.test.ts`, `tests/repo/nightly-fix-logic-report.test.ts`.
3. **gate:fast pin tests: DONE.** `PIN_TESTS` in `tools/ci/gate-fast.ts` always run by name; tests `tests/repo/gate-fast-pins.test.ts`, `tests/repo/gate-fast-ideas-pins.test.ts`.
4. **Machine-wide gate slot: DONE.** `tools/ci/cpu-slot.ts`; tests `tests/repo/cpu-slot-env-ms.test.ts`, `tests/repo/gate-fallbacks.test.ts`.
5. **hero-artist approval: DONE by removal.** `.claude/agents/hero-artist.md` no longer exists (deleted in 60d750918, claude-agents-skills-cleanup); `.claude/agents/art-director.md` is the gate. Residual: `.claude/rules/hero-art.md` line 10 still says "Show a contact sheet ... in chat before rigging or release" (line 9 "owner-local contact sheet"). Owed to the coordinator (`.claude/` edit); see the leftovers idea.
6. **Prune merged worktrees: DONE.** `tools/dev/worktree-prune.ts` (`pnpm worktree:prune`); tests `tests/repo/worktree-prune.test.ts`, `tests/repo/worktree-prune-parse.test.ts`.
7. **Cheap probe and stop rule in planner briefs: OWED to the coordinator.** `.claude/agents/small-planner.md` has no probe or stop-rule wording (grep finds none). `.claude/` edit, not built.
8. **Brief preflight (`ls` of input paths): OWED to the coordinator.** No `.claude` rule or brief template names it. `.claude/` edit, not built.
9. **Quiet-agent check: DONE.** `tools/dev/quiet-agents.ts` (`pnpm agents:quiet`); test `tests/repo/quiet-agents.test.ts`.
10. **Phone-only e2e cases: DONE (nothing left to delete).** `tests/e2e/responsive.spec.ts` `VIEWPORTS` are all desktop (800x600 to 3440x1440) and line 86 notes the retired phone smoke tests; no phone case remains.

Items 1 (template wording), 5 (hero-art.md), 7 and 8 are coordinator edits to `.claude/` files. They are filed once in `efficiency-2026-11-23-leftovers.md`.
