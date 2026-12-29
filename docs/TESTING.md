# Testing

How to run, place and write tests. Run everything with `corepack pnpm <script>` (or plain `pnpm` if corepack is enabled).

On a fresh clone: `pnpm gate:commit` is the whole local check without a browser, and `pnpm e2e` runs Playwright on your own
machine (install chromium first, below). The GPU PC, the nightly LaunchAgents and the push slots described further down belong
to the owner's machine; nothing in the game or its tests needs them.

## Commands

| Command | What it runs |
|---|---|
| `pnpm test` | Vitest projects `core` and `repo` (node): unit tests in `src/**/*.test.ts`, plus `tests/repo/`, `tests/lint/` and `tests/sim/` |
| `pnpm test:legacy` | Vitest project `legacy`: `tests/legacy/**`, integrity of the recorded legacy fixtures (no legacy code runs) |
| `pnpm oracle:restore` | Opt-in: extract the legacy game from git tag `legacy-crafty-1.0` into the gitignored `.oracle` directory (never `user.properties`) |
| `pnpm test:oracle` | Vitest project `oracle`: `tests/oracle/**` characterization tests that run the restored legacy code in `node:vm`; without `.oracle` one skipped placeholder prints how to restore it |
| `pnpm test:browser` | Vitest project `browser`: `tests/browser/**/*.browser.test.ts` in headless Chromium, Firefox and WebKit (local runner; `pnpm test:browser:pc` routes the same run to the PC cpu-short lane through the e2e router kind `vitest-browser`, PC only, no Mac fallback; engines come from `playwright install chromium firefox webkit` in the PC clone) |
| `pnpm e2e` | Playwright (`playwright.config.ts`): `tests/e2e/*.spec.ts` against `vite build --mode test` (written to the per-checkout `tte-e2e-build` directory inside the git dir, never `dist/`) served by `vite preview` through `tools/ci/e2e-server.ts` on the checkout's own port (`tools/ci/e2e-port.ts`; `E2E_PORT=n` picks another port for parallel worktrees) |
| `pnpm visual:capture`, `visual:abilities`, `visual:stills`, `visual:pacing`, `visual:regress`, `visual:update` | Visual QA (`playwright.visual.config.ts`, `tests/visual/`): screenshots, videos, frame pacing and screenshot regression; `ci:local --visual` adds `visual:capture`, `visual:pacing` and `visual:regress`. See [VISUAL-QA.md](VISUAL-QA.md) |
| `pnpm golden:record` | `tools/gen/record-golden.ts`: rewrites the bot-vs-bot goldens in `tests/fixtures/replays/`; `--ruleset arcade` writes only the Arcade goldens (every `arcade-*.replay.json`, AI-played or hand-scripted; `buildOutputs` in that file) and leaves the Classic goldens alone |
| `pnpm fun:gates` | `tools/ci/fun-gates.ts`: the nightly fun gates. Plays Arcade (AI level 3, all 66 pairings of the 12 original heroes (`--roster full` for all 24), `--seeds 8`, `--team-sizes 1,2`) headlessly, judges round length, time-over rate, stalemate (stall) rate, first-hit time, combo median/p90, hits per minute, comeback rate, multi-hit combo share and the per-race win-rate spread (worst/best race) against the inclusive bands in the committed `tools/ci/fun-gates.json`, plus a latency mark (wall ms per sim second); writes `out/fun-gates.json`, exits 1 on a miss (`--no-fail` to only report). Manual dispatch only (`.github/workflows/nightly-fun-gates.yml`, schedule removed 2026-11-17 to save Actions minutes); run `pnpm fun:gates` locally; not in PR CI. Move a band only on purpose, with `pnpm fun:noise` numbers in the commit. Metric maths: `tests/repo/fun-gates.test.ts` |
| `pnpm fun:noise` | `tools/ci/fun-noise.ts`: one (team size, AI level) configuration (`--team-size`, `--ai-level`) played in several seed blocks (`--blocks 4 --block-size 8`, all pairings); prints per metric the block min / mean / max against the tight fun-gate bands, to size the noise before moving a band. Headless, minutes per configuration; run the four of 1v1/2v2 x AI level 2/3 in parallel |
| `pnpm range:probe` | `tools/sim/range-probe.ts`: Arcade 1v1, every pairing of all 24 non-void heroes, scripted AI (`--seeds 4`, `--ai-level 3`); prints each hero's kit (melee box, projectile speed and travel time) and hits landed by centre-to-centre distance bucket (melee / ranged / other); writes `out/range-probe.json`. Read-only, never touches `src/core` |
| `pnpm ability:usage` | `tools/sim/ability-usage.ts`: ability usage metrics. Plays every 1v1 pairing of the 12 original heroes (`--roster full` for all 24) with the scripted AI (`--ruleset arcade\|classic`, `--seeds 4`, `--ai-level 3`) and reports per hero and ability slot: casts (a rise of the slot's cooldown deadline in `SimState.abil`, so buffs, heals and omni fans count), casts per fighter-minute, uptime (active count above zero, or the buff's status on the hero), hits, damage and hits per cast (Arcade `hitConfirmed` only; Classic reports casts and uptime), and the slot's share of the hero's casts. Verdicts: dead (under 0.3 casts/min), rare (under 2), overused (over 85% of the hero's casts), else ok; lists dead and overused abilities and writes `out/ability-usage.json`. Dash, Parry (and guard), Weather and Charge are not ability slots: a second table counts them per fighter-minute from `dashed`, `parried`, `guarded`, `weatherChanged`, `chargeStarted` events (actor for dash, weather, charge; defender for parry, guard; also in the JSON as `moves`). Read-only, never touches `src/core`. Maths: `tests/repo/ability-usage.test.ts` |
| `pnpm ability:gates` | `tools/ci/ability-usage-gates.ts`: the nightly ability-usage gate. Runs the `ability:usage` Arcade measurement (`--seeds 8`) and exits 1 when a slot is dead (under `deadBelowCastsPerMinute`) or a hero's top slot passes its `maxTopShare` band in the committed `tools/ci/ability-usage-gates.json`; writes `out/ability-usage-gates.json` (`--no-fail` to only report). Runs in `.github/workflows/nightly-fun-gates.yml` (manual dispatch only since 2026-11-17; run locally); not in PR CI. Move a band only on purpose, with `ability:usage` numbers in the commit. Maths: `tests/repo/ability-usage-gates.test.ts` |
| `pnpm exec tsx tools/ci/ranged-spacing-gates.ts` | `tools/ci/ranged-spacing-gates.ts`: the nightly line-up gate for slot-1 ranged heroes (first ability is range/debuff/omni). Runs the `range:probe` Arcade measurement (`--seeds 4`) and exits 1 when a hero's median ranged-hit distance is under its `minMedianRangedHitPx` band in the committed `tools/ci/ranged-spacing-gates.json` (or it has under `minRangedHits` hits); writes `out/ranged-spacing-gates.json` (`--no-fail` to only report). Runs in `.github/workflows/nightly-fun-gates.yml` (manual dispatch only since 2026-11-17; run locally); not in PR CI. Raise a band when the AI spacing work lands, with `range:probe` numbers in the commit. Maths: `tests/repo/ranged-spacing-gates.test.ts` |
| `corepack pnpm exec tsx tools/sim/super-timing.ts` | Super timing probe (qa-r27): every race's super pressed with one bar at an idle foe on the same row (`--victim all\|<race>`, `--gaps 0,200` px clear of the caster's edge, `--json`); prints per caster the frame of the first damage (steps after the press, freezes and hit-stops included), the damage dealt by frames 20/30/60/90 and the total, as % of the foe's max HP (`--level` sets the heroes' level, default 1). Targets: first damage within 20 frames, about 25-35% when every hit lands. The in-core twin is `src/core/sim/systems/arcade/super-timing.test.ts`. Read-only |
| `pnpm fun:report` | `tools/sim/fun-report.ts`: plays AI-vs-AI matches (`--ruleset arcade`, `--team-size 1\|2`, `--all` for the 66 pairings of the 12 original heroes, `--roster full` for all 24) and prints the [FUN-DESIGN.md](FUN-DESIGN.md) section 4 metrics from `tools/sim/fun-metrics.ts`; writes `out/fun-report.json` |
| `pnpm replay:verify <file...>` | `tools/replay-verify.ts`: re-simulates replay files headlessly; exits 1 on a hash mismatch |
| `pnpm docs:gen` | `tools/gen/gen-design-tables.ts`: refreshes the generated tables in `docs/GAME-DESIGN.md` |
| `pnpm lint`, `pnpm typecheck`, `pnpm depcruise`, `pnpm build` | ESLint (including the `src/core` determinism bans; `tools/**/*.{ts,mts,mjs,cjs}` is linted too, without type info and with `no-explicit-any`, non-null assertions, `no-console`, `no-useless-assignment`, `no-dynamic-delete` and `no-require-imports` relaxed), `tsc -b`, dependency rules, typecheck plus Vite build |

The per-merge check is `pnpm gate:fast` (see "Tiered gate"). For a risky change (`src/core`, goldens, balance, build) run the full set by hand (`pnpm gate:commit` runs it, plus `size:check`). GitHub Actions runs only once a day, see [DEPLOYMENT.md](DEPLOYMENT.md), and runs `test:coverage` (which includes the `dom` project that `pnpm test` skips) and `test:browser` but NOT e2e. The full set:
`pnpm lint && pnpm typecheck && pnpm depcruise && pnpm test && pnpm exec vitest run --project dom && pnpm test:legacy && pnpm build`.
Browser runs are not part of that set: the nightly run on the owner's GPU PC is the safety net (the important tier each night, see "Nightly full e2e"), and `pnpm e2e:smoke` or `pnpm e2e:pages` (when the base path or build changed) are optional checks for risky changes (with a PC configured they run there, see "Routing e2e to the PC"); e2e is not a CI job.

`pnpm size:check` (after `build`) enforces the structural bundle checks (menu is Phaser-free and sim-free; there are no byte budgets); see [PERFORMANCE.md](PERFORMANCE.md).

`pnpm ci:local` runs all of the above plus `e2e`, `e2e:pages` and `test:browser` per launchable engine and prints a summary
table (`--fast` skips browsers); use it instead of waiting for Actions. See [DEPLOYMENT.md](DEPLOYMENT.md).

Browser engines for `test:browser` and `e2e` need `pnpm exec playwright install chromium firefox webkit` once (e2e uses chromium only).

### Running the suite while other agents build

Run the full suite (`gate:commit`, `pnpm test`) in one place at a time; several full runs plus agent builds push load1 to 100+ and
turn heavy tests into timing-only failures. Check `uptime` first and wait if load1 is above about 40. `gate:commit` caps vitest
workers (`VITEST_MAX_WORKERS`, a quarter of the cores, minimum 2) whenever load1 is above the core count (`loadEnv` in
`tools/ci/gate.ts`; an explicit `VITEST_MAX_WORKERS` wins); this changes only how many files run at once, never the results.
The slow property cases carry an explicit 900 s timeout, a hang guard that asserts nothing.
Vitest `testTimeout` and `hookTimeout` are both 240 s in every project (`TEST_TIMEOUT_MS` in `vitest.config.ts`; the vitest hook default of 10 s
failed real-git `beforeEach` hooks under load). Subprocess-heavy files carry named hang-guard limits (`tests/repo/gpu-ctl-py.test.ts`: 32 s alone, 300 s
guard, Python dumps its stack and exits at 280 s via `faulthandler.dump_traceback_later`, so a hang is a red naming the stuck line). Only the pure wall-clock test in `tests/repo/sim-perf.test.ts` is skipped, with a printed reason, when load1 exceeds 4x the core count
(`LOAD_SKIP_FACTOR`); correctness and allocation checks always run. Never add retries or loosen assertions for load.

### Builder checklist

1. Verify the item still reproduces on current `main` (it may already be fixed by a merge).
2. Rebase the worktree on `main` before the final gate.
3. Run `pnpm check:pc` (the same checks as one PC unit-lane job, no Mac load; it also runs the `tests/repo` guards that `mq-add` runs for the changed files, picked by the same selection (`queueGuards`), and a docs-only diff submits no job and runs just those guards on the Mac, exit 1 when one is red; exit 94 means the PC is down: report it; exit 84 means a changed e2e spec has a stale `srcTests` row, nothing was submitted: run the `e2e:durations -- --sync-src --write --only <spec>` line it prints and commit the json) or, on the Mac, `pnpm check:builder` (changed-file tests, tsc, depcruise when a `src/**/*.ts` file changed, eslint under the CPU slot; risk paths run `gate:fast` instead; before a risk path goes anywhere it first runs the `tests/repo` guards `mq-add` runs, through the same function (`touchedGuards` in `tools/ci/mq-add-guards-precheck.ts`): a red one is exit 88, names the tests and submits nothing, while a run that is skipped (`MQ_ADD_SKIP_GUARDS=1`), cannot run or selects nothing is printed, is not a pass, and does not stop the check); what the merger runs after the merge depends on its switches (`postMergeSteps` in `tools/ci/merge-queue-pure.ts`; see [PROCESS-FLOW.md](PROCESS-FLOW.md)): the cheap check with the optimistic-merge switch on, typecheck plus a few guards with the no-laptop-gates switch on, else `gate:fast` (a builder's green `gate:fast --base main` lets that last one skip when main has not moved); which check runs when is the canonical [cadence table](OPTIMISTIC-CI.md#cadence).
   Never pipe a check through `tail` (it loses the exit code): redirect to a log and record the code, `pnpm check:builder > .scratch/check.log 2>&1; echo rc=$? >> .scratch/check.log`, then read the log.
   `pnpm check:builder --pc-only --mq-subject "Merge <what> (<WP id>)"` queues the branch at the front of the merge queue (line 2 of `TTE_MQ_QUEUE`, default `~/claudetmp/mq.queue`) when the PC gate exits 0; any other exit queues nothing.
   Exit 95 from `check:builder` or `gate:fast` is not a red test: the PC job gave up waiting for the lane, load or RAM and printed `PC busy, nothing was tested`; `--pc-only` retries once after 60 s before reporting it (`coord:tick` prints such a ledger row as `BUSY`, not `FAIL`). Run it again later.
   Never pipe a check through `tail` (its exit code replaces the real one): run `corepack pnpm -s check:quick` (typecheck, depcruise, eslint of changed files, no pipe; real exits in `.scratch/check-quick/exit-<step>.txt`, one summary line).
4. Check the caps in `tests/repo/file-size.test.ts`: split a file, never grow one past its cap.
5. Copy the router's `e2e ran on:` line into the report; never force the Mac.

Efficiency: a daily efficiency cron (owner-run, outside the repo) reviews gate and test speed; record its findings in `ideas/`.

`isolate: false` for the vitest `core` and `repo` projects was tried and not kept (2026-11-21, measurements, load 14-25): `pnpm test` took 139.6 s and 136.3 s with isolation and 125.5 s and 121.1 s without (about 14.7 s saved on the mean, under the 15 s bar). Both configurations passed apart from one flaky `tests/repo/gate.test.ts` treeKey failure in each baseline run; re-try only if the suite grows much slower.

### Property tests

`src/core/sim/sim-property-*.test.ts` uses fast-check. Environment variables:

| Variable | Default | Meaning |
|---|---|---|
| `SIM_FUZZ_RUNS` | 25 | Property runs per test (raise for a nightly-style soak) |
| `SIM_FUZZ_TICKS` | 300 | Maximum ticks per run |
| `FC_SEED` | `0x7a11` (31249) | fast-check seed; pinned so failures reproduce. Use the seed printed by a failure |

Example: `SIM_FUZZ_RUNS=500 SIM_FUZZ_TICKS=1500 pnpm test`. Single file: `pnpm exec vitest run --project core src/core/sim/sim-property-*.test.ts`.

## Where each kind of test lives

| Kind | Location |
|---|---|
| Unit tests for `src/core`, `src/game`, `src/ui` | Colocated next to the code: `src/**/<name>.test.ts` |
| Data tables vs legacy | `src/core/data/*.test.ts` (compare against `tests/fixtures/legacy/*.json`) |
| Determinism, snapshot, replay | `src/core/sim/*.test.ts`, `src/core/replay/replay.test.ts` |
| Characterization of legacy behaviour (oracle-only) | `tests/oracle/*.characterization.test.ts`, fixtures in `tests/fixtures/legacy/`; fixture integrity in `tests/legacy/fixtures.test.ts` |
| Known legacy bugs (oracle-only) | `tests/oracle/known-bugs.characterization.test.ts` (tagged `// KNOWN-BUG:<slug>`, see `docs/legacy/KNOWN-BUGS.md`) |
| Repo and docs guards | `tests/repo/*.test.ts` |
| ESLint ban checks | `tests/lint/core-bans.test.ts` with samples in `tests/lint/fixtures/` |
| Cross-engine determinism | `tests/browser/determinism.browser.test.ts` |
| End to end (real browser, real build) | `tests/e2e/*.spec.ts` |
| Accessibility (axe audit, keyboard-only, reduce motion, rebinding, gamepad, announcements) | `tests/e2e/a11y.spec.ts`, `keyboard.spec.ts`, `a11y-features.spec.ts`; see [ACCESSIBILITY.md](ACCESSIBILITY.md) |
| Hit feedback (fake sinks: 100% feedback coverage over real Arcade matches, reduced motion; the V6 flash in the browser) | `src/game/fx/event-fx.test.ts`, `src/game/views/character-view.test.ts`, `src/game/hud/arcade-hud.test.ts`, `tests/e2e/arcade-juice.spec.ts`, `tests/e2e/manual-fx-age.spec.ts`, `src/game/hud/combo-anchor.test.ts`, `src/game/hud/combo-anchor-moved.test.ts` (anchored combo counter) |
| Arcade Versus (setup builder, Arcade AI levels, recorded flag, no storage access; no save store in its modules; 2v2: team-size and partner parsing, the AI's seeded partner, the per-hero AI, every hero's end state; e2e: on the menu by default, hit, super from X, KO, results, rematch, save untouched; the 2v2 picker, tag on 3 and the touch Tag button, KO entrance, 2v2 results; 3v3: the third hero only in 3v3, a BENCH line each, Tag 2 on the 4 key, three KOs a round, results with all six; reduced motion keeps the call full size; swap press: one tag per press and the cooldown message; KO entrance size and edge clipping at each viewport; swap flash) | `src/game/app/arcade-setup.test.ts`, `tests/repo/arcade-no-save-writes.test.ts`, `tests/e2e/arcade.spec.ts`, `tests/e2e/arcade-tag.spec.ts`; the production path (`?ff=` ignored, on by default, lazy chunk under the Pages subpath) in `tests/e2e-pages/pages-arcade.spec.ts` |
| Online quick match through the relay (the spec builds its own bundle; no @smoke online spec; `?ff=netbot`, `?netsim=` and `__TTE__.net()` are dev/test only; `LockstepSession.checkpoints()` unit test) | `src/testing/net/checkpoints.test.ts`, `tests/e2e/online-quick.spec.ts` |
| Tester mode (cheat core, session and save slot, UI pieces, e2e) | `src/core/tester/tester.test.ts`, `src/game/platform/tester/session.test.ts`, `src/ui/tester/tester-ui.test.ts`, `tests/e2e/tester-mode.spec.ts`; see [TESTER-MODE.md](TESTER-MODE.md) |
| Legacy loader stubs (Crafty, jQuery, DOM, clock, seeded random) | `src/testing/legacy/` |
| Golden replay | `tests/fixtures/replays/*.replay.json` (random-vs-random, random-2v2-ch3 and the arcade-* replays) |

## Characterization fixtures

`tests/fixtures/legacy/*.json` and `tests/fixtures/legacy/saves/` record what the legacy code does (the frozen parity
evidence; the code itself is retired, see [legacy/ARCHIVE.md](legacy/ARCHIVE.md)). The `tests/oracle` tests compare the restored legacy code against them, and port tests (for example `src/core/data/abilities-a.test.ts`) read them as the oracle.

Regenerate with `pnpm oracle:restore` then `TTE_UPDATE_FIXTURES=1 pnpm test:oracle` (the tests rewrite the files they cover instead of only comparing).

When this is allowed:

- Only when the legacy test harness or stubs changed, or a fixture is new. The legacy code is frozen (git tag `legacy-crafty-1.0`), so a changed fixture
  without a harness change means the characterization is wrong or something unintended moved.
- Review the full `git diff tests/fixtures/` and explain it in the commit message. Never regenerate just to turn a red test green.
- Never regenerate to bless a port divergence. Port parity bugs are reproduced, with the correct behaviour written as `it.fails(...)`
  tagged `// KNOWN-BUG:<slug>`; only a `fix-*` work package flips them.

The golden replay is separate: run `pnpm golden:record` only when a simulation change is intended. Bump `SIM_VERSION`
(`src/core/version.ts`) in the same change, review the hash diff, and say why in the commit message. The browser gate then checks
that Chromium, Firefox and WebKit reproduce the committed hashes.

## Guard tests (`tests/repo/`, `tests/lint/`)

- `tests/repo/repo-map.test.ts`: every top-level directory tracked by git and every `src/*` directory must appear in
  `docs/REPO-MAP.md` as `` `dir/ `` text, and every backticked directory in that file must exist. Adding a directory means
  updating the map in the same change.
- `tests/repo/e2e-assertion-ledger.test.ts`: e2e assertion ledger. `tools/ci/e2e-expect-count.ts` counts `expect(` per file under `tests/e2e` (specs and `support/`) and the test compares it with `tests/e2e-expect-baseline.json`. A count that drops, or a deleted spec, fails unless `tests/e2e-removed-assertions.json` has an entry `{spec, assertion, newHome, note}` for that spec whose `newHome` is an existing spec/test path (or the literal `evidence-lane` with a note). Counts may rise freely. The alternative is lowering the baseline on purpose with `pnpm exec tsx tools/ci/e2e-expect-count.ts --write`.
- `tests/repo/wait-until.test.ts`: every wait loop uses `sh tools/ci/wait-until.sh --timeout SEC --interval SEC -- <test command>` (exit 0 on success, 124 on timeout, default 1200 s, max 3600 s), never a bare shell `until` loop that sleeps (nine such loops leaked for up to 9 h on 2026-11-30). The test also fails when a tracked `.md`, `.sh` or `.json` file under `.claude/` or `docs/` contains a shell `until`/`while ... do ... sleep` loop (one or several lines); it does not see loops a builder types into a Bash call.
- `tests/repo/no-team-block-alias.test.ts`: `SimState.team` is per entity, `SimState.teams` is the per-team block. The test
  fails when a `.team[...]` index looks like a per-team block offset (`TEAM_`, `TeamField`, `STRIDE`, `idx`, `*` ...). Use `.teams[...]`.
- `tests/repo/classic-hash-pins.test.ts`: every Classic golden in `tests/fixtures/replays/` (flags without `rulesetArcade`)
  keeps a pinned `hashes` list and `finalHash`, so an Arcade `SIM_VERSION` bump (a header-only golden diff) cannot hide a
  Classic hash change ([FUN-DESIGN.md](FUN-DESIGN.md) section 6). A new Classic fixture needs a pin in the same change.
- `tests/repo/arcade-moves-coverage.test.ts`: coverage by events for the scripted Arcade goldens `arcade-moves.replay.json`,
  `arcade-weather.replay.json` and `arcade-tag.replay.json` (inputs authored with `tools/gen/arcade-script.ts` as named steps with durations, no AI; since WP 35 the weather needs a full charge, so `arcade-moves` has p2 fire 35 blasts off the right wall before its weather and `arcade-weather` walks laps to charge each cast; since WP 31 the seeds of `arcade-moves` and `arcade-tag` are picked so the first stage is not earth, so a rock does not break their timings, and `arcade-weather` ends with a second sandstorm so a rock stops shots and an earth hero walks over one). It
  replays them and asserts each mechanic fired at least once: a buffered cast (a cast on a tick whose button was already
  released), a 3+ hit combo with scaled damage, a counter hit, a dash with a perfect dodge, a charge that arrives, a guard with chip, a guard break,
  a parry that reflects a projectile, a diagonal (8-way) shot that lands, a meter-built super with its 16-tick freeze and a KO
  by the super's last hit, all five weathers (and a hit under one), a clash that
  destroys both and one won by element whose projectile then lands, and best of three (a KO, a time over, a super KO, then
  `matchEnded` 2-1), and the 2v2 tag team (a manual tag whose entrance attack is hit 2 of a combo, a KO entrance, a
  round that ends only when both heroes of a side are down, a benched hero healing). It also checks that the committed files equal what the scripts record today. When a sim change moves a
  hit by a few ticks, this fails by mechanic name; re-tune the offset in the script (trace the events), then
  `pnpm golden:record --ruleset arcade`. When a data change moves how much a hit takes off (WP-arcade-numbers), re-tune the
  `BEAT_ROUND_*` cone counts and the `GUARD_*` hold and blast counts at the top of `movesScript` instead. The files also run in the Node verification above and in the cross-browser list.
- `tests/repo/arcade-rules-golden.test.ts`: the same kind of coverage for `arcade-rest-walls`, `arcade-top-wall` and `arcade-time-over` (`tools/gen/arcade-rules.ts`), which hold the SIM_VERSION 192 rest, wall-shot, time-over and sudden-death rules under the hash checkpoints.
- `tests/repo/fun-metrics.test.ts`: the fun-metrics reducer on synthetic events, and the `run-match` `--ruleset/--team-size/--ai-level` options (Classic results unchanged).
- `tests/repo/fun-gate.test.ts`: REPORT-ONLY Arcade sample (`fun:report` numbers, per-race win rates and the WP-arcade-numbers bands marked `ok` or `OUT` are printed); it asserts only that the run is deterministic, super and combo coverage and that the bands are computed, never metric values.
- `tests/repo/balance-gate.test.ts` also checks the Arcade baseline `tests/fixtures/balance/arcade-baseline.json` (every race, `ARCADE_PARAMS`) and that the Classic parameters stay as they are. `pnpm balance:compare --ruleset arcade` diffs it in the manual-dispatch-only nightly workflow (since 2026-11-17; run locally), report only ([BALANCE.md](BALANCE.md) "Arcade numbers"). The 3v3 baseline `tests/fixtures/balance/arcade-3v3-baseline.json` (`--ruleset arcade --team-size 3`, 16 seeds) is checked for every race, `ARCADE_3V3_PARAMS` and the 40 to 60 band. The 2v2 baseline `tests/fixtures/balance/arcade-2v2-baseline.json` (`--ruleset arcade --team-size 2`, 8 seeds) is checked the same way, and `tests/repo/fun-gate.test.ts` plays a 2v2 sample, report only.
- `src/core/sim/arcade-numbers.test.ts`: the Arcade numbers table invariants: one row per playable race, integer per mille inside bounds, Classic max health unchanged while Arcade floors `hpPm` of it, and the cooldown overrides (Classic always gets the legacy cooldown).
- `tests/repo/docs-tables.test.ts`: the generated tables in `docs/GAME-DESIGN.md` must equal the output of `pnpm docs:gen`.
- `tests/repo/links.test.ts`: every relative markdown link in `README.md`, `CONTRIBUTING.md` and `docs/*.md` must resolve.
- `tests/repo/assets-manifest.test.ts`, `tests/repo/cine-scripts-a.test.ts`: asset manifest and ported cinematic data checks (their checks against the legacy text or manifest generator run only when `.oracle` exists).
- `tests/lint/core-bans.test.ts`: lints sample files to prove the `src/core` bans (`Date`, `Math.random`, transcendental `Math`,
  DOM globals and so on) are enforced.
- `tests/repo/tools-ci-cli-referenced.test.ts`: every `tools/ci/*.ts` with a CLI entry must be named in `package.json`, `docs/**/*.md`, `.claude/**` or another non-test `tools/` file. A new helper without a script gets a line in the list below.

### Read-only CI helpers (run by hand with `tsx`)

- `pnpm mutant <file> <sed-expr> <vitest-file>...` (`tools/dev/mutant.ts`): applies one `sed -E` mutant, runs vitest on the named files, always restores the file (also on failure or Ctrl-C), prints KILLED (exit 0) or SURVIVED (exit 1); exit 2 when the expression leaves the file unchanged.
- `tools/ci/dropped-test-cases.ts [baseRef=main] [headRef=HEAD]`: warns when a merge or rebase result lost `it(`/`test(` cases the base ref had (exit 0 clean, 1 cases dropped).
- `tools/ci/guards-for-files.ts [base=main]`: maps changed files to the `tests/repo` guard tests that read them, one test file per line, so a rebase fixer resolving a conflict in `src/` runs the source guards too.
- `pnpm idea:lint [file.md ...]` (`tools/ci/idea-lint.ts`): checks ideas front matter (status exactly idea/planned/in-progress/done/epic and matching its folder, `added:` and a valid `priority:` present); exit 1 lists `file: reason`.
- `tools/ci/merge-precheck.ts <branch> "<subject>" ...`: before a merge chain, prints the idea slug `merge:queue` derives from each subject and its folder on the branch and on main; warns on the exit-18 done twin and the exit-19 idea not moved (exit 1 on any warning, 2 on usage).
- `tools/ci/open-branch-duplicate-slugs.ts`: lists open `worktree-*` branches ahead of main that share an idea slug, so duplicate builders can be dropped early (exit 1 when any group).
- `tools/ci/mutation-audit-rank.ts --dir <path> [--brief]`: ranks the files of a directory by source lines per expect count and, with `--brief`, prints a mutation-audit builder brief (read-only, exit 0).
- `tools/ci/evidence-shadow-report.ts [path]`: reports `evidence-shadow.jsonl` (written by the pusher beside the evidence ledger), one line per shadow verdict and a summary (exit 0 always).
- `tools/ci/evidence-shadow-scan.ts [log] [ledger]`: counts `evidence (shadow): would refuse` lines in the nightly log per night, how many of those nights still pushed (a false refusal), and the shadow ledger's refuse rows per day (exit 0 always).
- `tools/ci/e2e-red-queue.ts add <spec>@<sha>... | run | status`: the e2e red rerun queue (not read-only: `add` and `run` change `tte-gate/e2e-red-queue.json`); pending reds go into one batched rerun through the e2e router, at most one submit an hour and none 22:30-07:00.
- `tools/ci/e2e-owed-runs.ts`: lists e2e verifications owed because the PC short lane was starved (open ideas that say "owed" and carry a `corepack pnpm e2e -- <spec>` command); read-only, runs no browser.

## Turning a playtest into a regression test

1. Record: play with `?ff=record` (dev and test builds) or tick **Record Versus playtests** in Settings (Versus only, default off;
   nothing is recorded or stored without it, no telemetry, local only). Every tick's final command pair goes into a replay in the existing
   format (seed, rosters, flags, `simVersion`, RLE inputs, hash checkpoints every 50 ticks). Only a match that reaches its end counts.
2. Save: on the results screen press **Download replay** (a `.replay.json` file). The last 5 are also kept in IndexedDB
   (`tte-replays`) and listed in the viewer.
3. Check by eye: open `#replay` (Settings has a link), choose the file and watch it at 1x/2x, pause or single-step; the status
   line shows `Replay finished`, or from which time the replay no longer matches the original fight (the first bad checkpoint).
4. Promote: copy the file to `tests/fixtures/replays/<name>.replay.json` and run `pnpm replay:verify tests/fixtures/replays/<name>.replay.json`.
   `tests/repo/replay-fixtures.test.ts` then verifies it (and every other fixture) in `pnpm test`.
5. A replay is tied to its `simVersion`. After an intended sim change, bump `SIM_VERSION`, re-record the goldens
   (`pnpm golden:record`) and re-record or retire playtest fixtures; never edit hashes by hand.

Cheat probes (`setHp`, `place`) change the live world outside the command stream, so a recording that used them is discarded.

## The `__TTE__` hook

`window.__TTE__` is a test-only object installed by `src/game/platform/test-hook.ts`. It exists only in dev and in
`vite build --mode test` (what Playwright builds); production builds drop it. It exposes `ready`, `version`, `scene`,
`state()` (route, scene, tick, paused), `hash()` (sim state hash), `step(n)` (pause and step the arena n ticks; the `arena` probe also has `stepLive(n)`, which lets the real keyboard decide the commands), `loadSave(json)`,
`listeners()` (live window/document listener count, 0 after leaving a battle), `settled()` (resolves after game teardown),
and `arena` / `cinematic` probes while those scenes run.

Typical e2e pattern (see `tests/e2e/app-flow.spec.ts`): `page.waitForFunction("window.__TTE__ && window.__TTE__.ready === true")`,
then drive it with `page.evaluate`. Arena demos start with the `?ff=arenaDemo` flag, cinematics with `?ff=cinematicDemo`. `?hero=<slug>&foe=<slug>` (dev and test builds) opens the real Versus arena (hero-element stage, normal HUD) with the chosen heroes, so a check can start as any hero (`tests/e2e/versus-hero-pick.spec.ts`); `?p1=<slug>` still works for the first hero.
Do not add game logic that reads the hook.

`state().route` is `location.hash`, which changes synchronously on click, before the router mounts the new screen on the
later `hashchange` task. `state().mountedRoute` is set by the router (test builds only) after the screen's `mount()` ran, and
`waitForRoute` waits on it, so keys pressed right after it hit the new screen. Screens with async content (Settings and other
save-backed screens show "Loading...") still need their own wait (`loaded()` in `tests/e2e/keyboard.spec.ts`).

### Driving the arena in a spec

- Wait with the shared `ARENA_READY` (`tests/e2e/parity/helpers.ts`), never a local copy: it also requires `arena.viewsReady()`. The Arcade
  views (round, weather, tag, defence) are lazy chunks that mount after the probe exists; a sim event emitted before they mount is not
  drawn (a "TAG!" call, a banner, a flash), and the probe then returns a state with no call. On a slow renderer (CI SwiftShader) the
  race shows up; locally it hides. Throttle to check: CDP `Emulation.setCPUThrottlingRate` rate 6 in a scratch copy of the spec.
- Drive ticks only with the probe: `step(n)` / `stepLive(n)` pause the live driver first, so no real-time tick lands between
  evaluates. Do not rely on wall-clock progress.
- Effects and manual stepping: while the driver is paused (`manual=1`, `step(n)`, `stepLive(n)`), frame-timed view effects hold their frame (hit flash, HUD damage numbers, white damage pops, hit rings, sparks, streaks, KO wash, the refusal line above the action bar). A probe read or capture right after a step still shows what that step spawned, and further steps do not age them. Tick-driven views (defence call-outs, the super cinematic, idle auras) move with each step. To see effects age and expire, call `arena.ageFx(true)` and wait on a probe (`expect.poll(() => shockFx().pops)`), never on wall-clock time; `ageFx(false)` holds them again. `shockSeek(ms)` puts the shock layer's wash, rings, gold numbers and pops at `ms` for a repeatable mid-life frame.
- Known limitation (product): in a real match the first ticks are the 70-tick intro, so a view mounting a few frames late never
  misses a visible event; mounted views do not replay events from before their mount.

### Keeping e2e stable and finding flakes

- **Config** (`playwright.config.ts`, `playwright.pages.config.ts`): `expect` timeout 10 s, `actionTimeout` 30 s (main config) (an unclickable element
  fails fast with a call log instead of eating the 60 s test timeout), `retries: 1` and `trace: 'on-first-retry'` only when `CI` is set.
  Locally retries stay 0, except the router's PC short and full lanes, which set `TTE_E2E_RETRIES=1`. Router `--retries N` (0 to 3) overrides that for one run (use `--retries 0` when measuring durations, so a timeout red is not doubled by its retry). A pass-after-retry is reported as "flaky" by Playwright: treat it as a bug, not as green.
  **Workers (owner, 2026-12-20):** `workers` is `Number(process.env.TTE_E2E_WORKERS ?? 1)`, so 1 everywhere except the PC full lane (`LANES.full.workers = 3` in `tools/ci/pc-job.ts`, sent to the job as `TTE_E2E_WORKERS` plus `--workers=3`); short and unit lanes stay 1. Router `--workers N` (for example `--workers 3`, clamped 1..6, `WORKERS_MAX` in `tools/ci/e2e-route-args.ts`; absent = the lane default) is the one-line way to compare (`tests/repo/e2e-route-workers-flag.test.ts`). `--workers=3` and `-j 3` are the same flag, and every router flag with a value takes the `=` form too (`tests/repo/e2e-route-equals-flags.test.ts`). Tests inside one spec file still run in order on one worker (no `fullyParallel`); only spec files run side by side. Findings: `ideas/done/e2e-workers-4-pc-lane-1220.md` (4 workers) and `ideas/done/e2e-full-3-vs-4-workers-measure-1221.md` (3 workers chosen, 15m36s against 17m56s).
  `E2E_PORT` (main) and `E2E_PAGES_PORT` / `E2E_PORT` (pages, default 4174) let worktrees run side by side.
  Parallel e2e or QA runs (several agents, several worktrees) must each set their own `E2E_PORT`, or they collide on the same preview server; QA runs use the range 7900-7999.
- **Boot readiness**: main suite `waitForReady` / `gotoReady(page, url)` (`tests/e2e/parity/helpers.ts`) = `__TTE__.ready`; then `waitForRoute`
  (`mountedRoute`) after navigation and `ARENA_READY` for battles. Pages suite (production build, no hook): `gotoMenu` in
  `tests/e2e-pages/helpers.ts` waits for the first menu button to be visible and enabled.
- **A code file lost on the first load** (the PC's network changes now and then): `retryFirstLoad`
  (`tests/e2e/support/transient-nav.ts`) loads once more when a document, script or style file of the first `goto` was lost to a
  transient network error; any other loss fails at once and names the file, and later loads are not touched. It is armed by
  `collectErrors`, `seedViaGameMaster`, `gotoReady` and the shared fixture, so call one of them before the first `goto`.
- **Leaving a live arena:** close the page and open another with `freshPage` (`tests/e2e/support/fresh-page.ts`), never
  `goto('about:blank')`, which took over 20 s on a loaded PC. `tests/repo/e2e-no-arena-about-blank.test.ts` lists the allowed uses.
- **Never** `waitForTimeout` in `tests/e2e*` (teardown: `__TTE__.settled()`; async saves: wait for `#main`; Settings/other save-backed
  screens: wait for their own content). Assert on what the player sees; do not click a selector the menu does not have. The menu is
  World Tour, Versus, Online, Settings, Help; About, Wiki, Key Bindings and Story live on Help (`li[data-route=...] a`).
- **E2E waits and failure capture.** Import `test` and `expect` from `tests/e2e/support/test.ts`. On a failed or timed-out test it attaches `console.txt` (console messages and page errors) and `tte-state.json` (`__TTE__` route, scene and tick) to the report. Specs with a second page call `captureConsole(page, testInfo, name)`. Wait for page state with `waitFor(page, 'what', predicate, {timeout?})` or `waitForArena(page)` from `tests/e2e/support/wait.ts`, so a timeout names what was awaited and the app state. Always pass `{ message }` to `expect.poll`. Never use `waitForTimeout`. `tests/repo/e2e-raw-waits.test.ts` ratchets raw `waitForFunction`, `waitForTimeout` and unlabelled `expect.poll` against `tests/repo/fixtures/e2e-raw-waits.json`: counts may only go down, and an `expect` floor stops a migration from dropping an assertion. After migrating a spec, lower its counts in the JSON.
- **Preview server health** (`tools/ci/e2e-server.ts`, policy in `tools/ci/e2e-server-policy.ts`): the `webServer` of the main and pages configs is a supervisor,
  not a bare `vite preview`. It runs vite directly (no pnpm in between), so a signal reaches vite itself; Playwright stops it with
  SIGTERM (`gracefulShutdown`), and it also stops (`stop: parent gone`) when its stdin closes, so a killed runner leaves no orphan. Each
  checkout builds into its own `<git-dir>/tte-e2e-build` (worktrees used to share one directory and wipe each other's build). An unexpected
  exit is logged with uptime, plain-words cause (143 = SIGTERM from outside, `SIGKILL` = OOM or kill -9), the class of vite's stderr
  (`port in use`, `file vanished (ENOENT)`, `too many open files`), and for a taken port the process that holds it (an ORPHAN has ppid 1).
  It restarts with backoff (250 ms doubling to 15 s), and gives up (`gave up:`, exit 1) after 20 fast failures or 50 restarts. A probe
  every 5 s kills a preview that accepts connections but never answers (4 refusals or timeouts in a row and 60 s since the last good
  answer; ticks late because the machine was starved do not count); a non-2xx answer is logged once and never kills.
  Each wait on something outside the supervisor has a limit and says so in the log (`did not finish within`): git, `lsof`/`ps` and the
  build are ended with SIGKILL, port picking and the front's listen fail, and a stalled upstream connect is dropped (limits in
  `DEFAULT_TIMING`). A timed-out wait in `tests/repo/e2e-server.test.ts` prints the step, the times, the last port probe, the child's
  last output and its processes (`tests/repo/helpers/e2e-server-waits.ts`).
  The log is `.scratch/e2e-server.log` in the checkout on the Mac (`TTE_E2E_SERVER_LOG` overrides; rotated to `.1` over 2 MB), and
  `e2e-server.log` in the results directory on the PC (fetched to `.scratch/remote-e2e/<id>/`). A healthy run starts with `start:`,
  then `build ok`, `preview started`, and ends with `stop: SIGTERM`. After a failed run the router prints the run's trouble lines
  (`preview server trouble during this run:`). To stop a run's server, signal its supervisor; never `pkill -f vite` (it also kills
  other worktrees' servers). Caveats: a test that runs inside a restart window (about 100 ms to a few seconds) still fails; and
  `TTE_BROWSER_SLOT_HELD=1` bypasses the slot, so it loses the one-build-per-checkout guarantee.
- **Finding flakes**: `E2E_PORT=4841 pnpm e2e:flake --repeat 5 tests/e2e/tour.spec.ts tests/e2e/arcade-` (`tools/ci/e2e-flake.ts`) runs the
  specs with `--repeat-each`, retries off, and prints pass counts per test (exit 1 if any test failed once). Extra args pass through
  to Playwright, e.g. `--config playwright.pages.config.ts`. Check a suspect on a slow machine with CDP CPU throttling (see above).
  `pnpm flake:hunt [--budget-min N] [--repeat N] [--dry-run]` (`tools/ci/flake-hunt.ts`) picks a slice from `tools/ci/flake-ledger.json`
  (specs never run first, then lowest pass rate, then slowest p90) and runs it through `e2e:flake` (PC only; refuses `CI=1`, the Mac and
  a missing remote), then merges the summary into the ledger (`tools/ci/flake-ledger.ts merge <summary.json>`). `--dry-run` prints the
  chosen specs and command and runs nothing.

## Dev and test URL switches

Every switch below works only in dev and test builds (`import.meta.env.DEV` or mode `test`); a production build ignores them. `ff` flags go in one comma list (`?ff=arenaDemo,arcade`); the rest are their own parameters. `tests/repo/dev-url-switches-doc.test.ts` fails when a switch read in `src/game` has no row here.

| Switch | Effect | Read in |
| --- | --- | --- |
| `?ff=play` | Enters the Phaser play path | `src/game/platform/flags.ts`, `src/game/app/main.ts` |
| `?ff=forceNoWebgl` | Pretends WebGL is unavailable, to show the error screen | `src/game/platform/flags.ts`, `src/game/app/main.ts` |
| `?ff=arenaDemo` | Play path starts a bot vs bot Arena after Preload | `src/game/platform/flags.ts`, `src/game/app/main.ts` |
| `?ff=arcade` | The `arenaDemo` match runs the Arcade ruleset | `src/game/platform/flags.ts`, `src/game/scenes/Arena.ts` |
| `?ff=cc` | Arcade matches play with crowd control on (never Online) | `src/game/platform/flags.ts` |
| `?ff=audio` | Test builds load the audio packs at boot (they are skipped by default; production always loads them) | `src/game/assets/load-list.ts` |
| `?ff=allpacks` | A straight-to-match test boot keeps the full pack list instead of skipping unused packs | `src/game/assets/load-list.ts` |
| `?ff=summons` | The `arenaDemo` Arcade match plants the Ember Moth (demo only) | `src/game/platform/flags.ts`, `src/game/scenes/Arena.ts` |
| `?ff=fastAnnounce` | The Announcer gap between spoken lines shrinks from 1500 ms so e2e specs need not wait real time | `src/game/a11y/announcer.ts` |
| `?ff=lockstep` | Online matches use plain lockstep instead of rollback | `src/game/platform/flags.ts` |
| `?ff=netbot` | An online match's local side is played by the Arcade scripted AI | `src/game/platform/flags.ts`, `src/game/app/online-arena.ts` |
| `?ff=cinematicDemo` | Play path starts the intro cinematic after Preload | `src/game/platform/flags.ts`, `src/game/app/main.ts` |
| `?ff=gemBurstPreview` | Draws the gem burst shard outlines per element on a canvas | `src/game/platform/flags.ts`, `src/game/app/main.ts` |
| `?ff=boardDemo` | Play path starts the Board scene with a fresh run | `src/game/platform/flags.ts`, `src/game/app/main.ts` |
| `?ff=record` | Records playtests (production uses the Settings checkbox) | `src/game/platform/flags.ts`, `src/game/app/arcade-setup.ts` |
| `?ff=failLoad` | Injects a save-load failure | `src/game/platform/flags.ts`, `src/game/app/flow-screens.ts` |
| `?ff=failSetup` | Injects a setup failure | `src/game/platform/flags.ts`, `src/game/app/flow-screens.ts` |
| `?ff=failGame` | Injects a game-start failure (looks like WebGL unsupported) | `src/game/platform/flags.ts`, `src/game/app/flow-screens.ts` |
| `?ff=failSave` | Injects one failed results save | `src/game/platform/flags.ts`, `src/game/app/flow-results.ts` |
| `?ff=holdSplash` | The tour's versus splash waits for a key or click instead of its timer | `src/game/platform/flags.ts`, `src/game/app/tour.ts` |
| `?ff=roster24` | Shows the unreleased heroes in the pickers and the new cut-ins | `src/game/app/arcade-pick.ts`, `src/game/fx/cutin-gate.ts` |
| `?ff=fps` (alias `showFps`) | Live FPS and frame-time overlay | `src/game/platform/fps-overlay.ts` |
| `?lobbyDemo=1` | The Online route shows the open-games panel with canned rows, no network | `src/game/platform/flags.ts` |
| `&lobbyHost=private` | With `lobbyDemo`, shows my own hosted game and its share code (`private` makes it private) | `src/game/app/online-lobby-demo.ts` |
| `?cheats=1` | Turns tester mode on at load | `src/game/platform/flags.ts`, `src/game/app/main.ts` |
| `?hero=<slug>` | Local hero of a real Versus fight (starts it) | `src/game/platform/flags.ts`, `src/game/scenes/Arena.ts` |
| `?foe=<slug>` | Opposing hero of that fight | `src/game/platform/flags.ts`, `src/game/scenes/Arena.ts` |
| `?p1=<slug>` | Swaps the demo arena's first hero (`hero` wins when both are set) | `src/game/scenes/Arena.ts` |
| `?seed=<N>` | Fixed seed for the battle and opponent draw | `src/game/platform/flags.ts`, `src/game/app/tour.ts` |
| `?manual=1` | The demo arena starts paused so a test steps every tick | `src/game/scenes/arena-probe.ts` |
| `?netsim=lat:..,jitter:..,loss:..,dup:..,seed:..` | Simulated network conditions for an online match | `src/game/net/netsim.ts`, `src/game/app/online-arena.ts` |
| `?matchticks=<N>` | Ends an online match as a draw at tick N | `src/game/app/online-arena.ts` |
| `?stallticks=<N>` | Online lockstep stall timeout in ticks (the online-result rig passes 1500) | `src/game/app/online-arena.ts`, `src/game/scenes/launch.ts` |

## Writing a new ability or character test

Abilities and characters are data in `src/core/data/` (`abilities-a.ts`, `abilities-b.ts`, `characters.ts`). Follow the pattern
in `src/core/data/abilities-a.test.ts` and `characters.test.ts`:

1. Add the data entry, then a colocated test that compares each field with the legacy fixtures
   (`tests/fixtures/legacy/data.json`, `abilities-range.json`, `abilities-effects.json`) imported from `tests/fixtures/legacy/`.
   Port the legacy numbers (ticks = ms / 20); do not hand-copy values into the test.
2. For sim behaviour, add a test beside `src/core/sim/step.test.ts` or `match.test.ts`: build a sim from a fixed seed, apply the
   ability through the Command bitset, step N ticks, and assert on events and state, not on rendering.
3. Assert determinism: the same seed and inputs give the same state hash, and snapshot then restore continues identically
   (`snapshot.test.ts` shows the round trip).
4. If the legacy behaviour is what you are matching and it is buggy, assert the buggy value and add the correct-behaviour
   case as `it.fails(...)` with `// KNOWN-BUG:<slug>`.
5. A gameplay-affecting data change moves the golden replay: bump `SIM_VERSION`, run `pnpm golden:record`, review the diff.
6. Run `pnpm test` and `pnpm test:legacy` (and `pnpm test:oracle` after `pnpm oracle:restore` when oracle-only parity evidence is involved); then the full pre-merge set above.

`src/core` tests obey the same bans as the code: no `Date`, `Math.random` or transcendental `Math`; randomness comes from the
seeded streams in `src/core/rng/`.

## Testing tester mode

Tester mode ([TESTER-MODE.md](TESTER-MODE.md)) is exercised at three levels:

- Pure parts (unit): the cheat state edits, `testerCapture` flag, cheat-replay refusal and save edits in `src/core/tester/tester.test.ts`; the session, throwaway save slot and `keepProgress` routing in `src/game/platform/tester/session.test.ts`; the key sequence, bench row view and badge text in `src/ui/tester/tester-ui.test.ts`; the Capture notices in `src/ui/screens/objectives.test.ts` and `src/game/hud/action-bar-slots.test.ts`.
- End to end (`tests/e2e/tester-mode.spec.ts`): the normal path (four stepped wins, objectives, chapter 2, Capture unlocked, usable at <=25% HP, captured monster joins the garrison) and the tester path (code, 3 heroes in a chapter-1 save, Capture, swap, benched health rising monotonically to the rest cap through `arena.bench()`, instant swap, real save untouched, replay flagged `cheats`).
- Guards: `tests/repo/replay-fixtures.test.ts` asserts no golden replay is a cheat replay; `tools/sim/run-match.ts` (balance gates) and `tools/gen/record-golden.ts` call `assertNoTesterFlags`.

The test hook (`window.__TTE__.arena`) gained `bench()`, `swapReadyTick()`, `cheat(c)` and richer `actionSlots()` (kind, label, disabled).

## DOM unit tests (happy-dom)

DOM-only code (menus, settings, key bindings, touch controls, pause dialog, the `el`/`byId` helpers, the About screen, the tour map SVG) is unit tested with happy-dom (already a devDependency; jsdom is not used). Give each new `src/ui` screen with DOM code a `*.dom.test.ts` next to it. Name the file `*.dom.test.ts`: the
`dom` vitest project (`vitest.config.ts`, environment happy-dom, `src/**/*.dom.test.ts`) runs it and the `core` project excludes it; keep the
`// @vitest-environment happy-dom` first line too so editors and a single-project run behave the same. Every other test stays in node.
`pnpm test:coverage` runs `core` + `dom` and checks per-directory floors (`src/core`, `src/ui`, `src/game`) in the vitest config. happy-dom
differs from browsers in places (no `setPointerCapture`, `FormData` includes disabled controls); keep those checks in e2e.

**Lazy `import()` and fixed-count flushes**: code that lazy-loads chunks (`AppFlow`) makes the first `import()` a real-time module
transform, which can outlast a "yield N macrotasks" helper under CPU load (this made `src/game/app/flow-*.dom.test.ts` flaky in the full run).
Warm those modules in `beforeAll` so later imports resolve as microtasks, or wait on the real condition (`vi.waitFor`), not a tick count.

## The GPU PC (browser e2e over ssh)

`tools/dev/remote-run.sh` runs a command in the offload clone on the Windows 4060 PC (WSL Ubuntu). Headless Chromium there used to
get no animation frames (`requestAnimationFrame` never fired, `page.screenshot` timed out, Playwright "element is stable" hung),
which made every e2e run red for no game reason. Cause, measured with a blank-page frame count: WSLg exports `DISPLAY=:0` and
`WAYLAND_DISPLAY=wayland-0` into the ssh session, and with them set the project's SwiftShader launch got frames in about 1 of 8
launches; with both unset it got 60 frames per second (WebGL still on) in 20 of 20 fresh ssh sessions. The script now unsets both
for every job. `--disable-features=Vulkan` also worked in a 5-launch trial (kept as a backup, not applied). Do not use
`--use-gl=disabled`: it gives frames but removes WebGL. Not tested: Windows locked or display off.

For commands that mention `e2e` or `playwright` (or with `--preflight`) the script first runs `tools/dev/pc-frame-check.cjs`: a blank
page must get at least 10 frames in 1 s and a screenshot within 5 s. A stall is reported as `status: error` (exit 96), not as a test
failure, and the command is not run. `--no-preflight` skips it. To probe by hand: `node tools/dev/pc-frame-check.cjs` in the clone
with `unset DISPLAY WAYLAND_DISPLAY`.

### When a change needs a browser run (owner, 2026-11-19; push rule changed 2026-11-20)

- **Push rule:** nobody pushes by hand; the push slots (23:00, 02:00, 05:00) push tested `main` ([cadence](OPTIMISTIC-CI.md#cadence)). `gate:push` is not required; it stays runnable as an optional check, as does `e2e:smoke` for risky changes. The nightly run on the GPU PC is the browser safety net; its failures are fixed or recorded.

- **Message-only spec edits** (titles, `expect` messages, helper wording; no selector, flow, assertion or timeout change): `gate:commit` is enough to merge. The nightly full run is the net; do not queue a short-lane run for them.
- **Full flags (nightly-e2e-full-flags-1222):** the weekly rest run (`--tier rest`, Sunday, Monday and Tuesday 10:00) sets every `TTE_E2E_*_FULL` flag (`e2eFullFlags()` in `tools/ci/nightly-e2e-flags.ts` scans tests/e2e for them, so a new rotation needs no list edit) so rotating specs run all cases weekly; the nightly sets none and stays short.
- **Rotating specs (2026-12-01):** `hero-portrait-shot.spec.ts` runs one of its 6 tests per night (5 disjoint hero pairs plus the World Tour test, picked by UTC day), so every hero is drawn at least once every 6 nights; `TTE_E2E_PORTRAIT_FULL=1` (or `SHOT_DIR`) runs all 6, `TTE_E2E_PORTRAIT_SLOT=<0-5>` pins one.
- **Spec or app changes that alter behavior:** run `e2e:smoke` plus the touched specs through the router, once. Pass all touched specs to ONE router call per merge batch (`pnpm e2e -- <spec1> <spec2>`), not one call per spec: each call pays its own PC queue wait (measured 11-22: a 1-spec job waited 254 s for 46 s of run; a 4-spec job waited 4 s and ran 2m51s).
- **Keep the PC e2e lane free 22:30-07:00 for the nightly run (owner idea, 2026-11-22; a convention; the router warns but does not block: `lateSubmitWarning` in tools/ci/e2e-route.ts prints a warning when a full or flake submit, at about 60 min estimated, may run past 23:00):** start no manual full or flake PC job that could still be running at 23:00. Start long manual runs before about 21:30 or after 07:00. (Measured 11-22: the nightly started 69 min late behind an 84-min manual flake job.)
- **While a full run holds the PC** (check `pnpm pc:probe`): do not start short-lane runs. Wait, or let the nightly run be the net. A red from a run that overlapped a full run is suspect (closed browser, `state lost` rc 93); re-run once alone before treating it as real.
- **Pushing after a full run (owner, 2026-11-19): no new reds, not a percentage.** A completed full run lists each red by file and title. Reproduce each once alone on the short lane, and every red also gets a follow-up stress task: a repeated run of that spec alone (`pnpm e2e:flake`, PC only, for example 20 repeats), filed as an `ideas/` file so it is not lost. The stress result classifies it: fails every time = real regression; fails some repeats = flaky, and the cause is the test (timing, a missing wait) or the app (a race), so fix the code, the test or both; never fails = could not reproduce, keep the note and watch the next nightly run. A red that does not repeat on the single re-run is flaky until the stress run says otherwise; a red that repeats and is not already known is new. Push when every red is flaky or already known and none is new since the last green push. A new repeating red blocks the push until it is fixed or its change is reverted. Since 2026-12-14 that block does not last for days: a red that passes when `pnpm reverify:reds` re-runs it on the newest PC green is no longer new, and the push slots push on that `e2e-specs` evidence (`reverifyOf`, `tools/ci/evidence.ts`; canonical text in [OPTIMISTIC-CI.md](OPTIMISTIC-CI.md#cadence)). `tools/ci/push-deadline.ts` pushes once origin/main is 20 h old and main is ahead, and writes a `push-deadline RED` alarm when no evidence accepts a sha. Each known red gets an `ideas/` file and a `tools/ci/known-red.json` entry (the "ticket"), and the fix loop applies (Sonnet builder in a worktree, `gate:commit` plus the touched spec, two failed attempts means it stays recorded). A run that did not finish (cancelled, `lost`) is not a verdict: re-run it. A pass-rate threshold such as 90% is not used; it would allow dozens of failures in one feature area.

### Routing e2e to the PC

`tools/ci/e2e-route.ts <run|smoke|pages|flake>` (the `pnpm e2e*` scripts) sends Playwright to the PC **by default** (owner, 2026-11-18): whenever `TTE_REMOTE` or `git config tte.remote <ssh-alias>` is set (the main checkout has it; set it in a new clone or worktree that does not inherit it; never commit the host, IP, user or key), and otherwise runs locally in a browser slot. `CI`, `TTE_E2E_LOCAL=1` and `--list`
force local. `pnpm e2e:remote` forces the PC; `e2e:local` is refused while a remote is configured unless `TTE_ALLOW_MAC_E2E=1`.

- **CI refusal:** with a remote configured, a truthy `CI` (not unset, empty, `0` or `false`) makes the router refuse instead of silently running browsers on the Mac; the coordinator can set `TTE_ALLOW_MAC_E2E=1`, and the run then prints `e2e ran on: Mac (CI) -> exit N`. `--list` stays local. GitHub Actions has no remote and stays local. Covered by `tests/repo/e2e-route-args.test.ts` and `tests/repo/e2e-route-ci-line.test.ts`.
- **Lanes:** a short lane (port 7970) and a full lane (port 7960); more than 150 tests times the repeat count picks full
  (`--pc-lane`, `--full` override). A busy lock exits 95. `tools/dev/pc-setup.sh` also creates the `unit` lane (clone `lanes/unit/tamingTheElements`, `locks/unit.lock`, `tmp/unit`, no Chromium) that `pc-job.ts` uses; without it `pc:probe` exits 97.
- **Jobs:** the source is bundled from git, uploaded, and run detached under `~/tte-offload/jobs/<id>/`; results are fetched to
  `.scratch/remote-e2e/<id>/` (report, results.json, test-results, output.log, health.csv, e2e-server.log). Ctrl-C cancels the PC job (exit 130) unless `--pc-detach`; stopping a follower of a queued job (`--pc-attach raw-<id>`, `nightly:collect`) leaves that job running; use `--pc-attach` / `--pc-status` later.
- **Exit codes:** 92 bundle verify, 93 lost/reboot, 94 unreachable, 95 lock busy, 96 frames stall, 98 refused arguments (`LineFilterError`: a `spec.ts:LINE` argument names a missing spec file, or a flag that neither the router, Playwright nor the flake tool knows; nothing is submitted), 3 upload/fetch failure, 2 usage. `file:line` and `file:line:col` work and go to Playwright unchanged. `-h`/`--help` prints the usage and exits 0 without touching the PC; a new Playwright flag must be added to `tools/ci/e2e-route-usage.ts`.
- **Screenshots from the PC:** with `SHOT_DIR=<dir>` set (relative to the worktree, e.g. `SHOT_DIR=.scratch/e2e-shots pnpm e2e -- tests/e2e/own-element-fx.spec.ts`) the router makes the job write PNGs to a fixed path on the PC, fetches it and copies the files into your local `<dir>` even when every test passes; the output says `screenshots: N copied to <dir>`. Without `SHOT_DIR` nothing changes.
- **PC only by default (owner 2026-12-01; was PC first, Mac fallback):** the router now behaves as `--pc-only` unless the coordinator sets `TTE_ALLOW_MAC_E2E=1`, so a short run never chooses the Mac when the PC is busy or down (the text below describes the Mac path that only the override or the pure `decide` function still reaches). A cached probe (`pnpm pc:probe`, 60 s TTL) and a pure decision function choose run, wait or fall back. Only short runs (<= 150 tests; run, smoke, pages; not `--pc`, `--pc-detach`, `--full`) may fall back to the Mac, in a browser slot with a load guard (`TTE_MAC_LOAD_MAX`, default 14), and never after a PC exit 0 or 1. Policy: `--pc-fallback <mac|wait|fail>` or `TTE_E2E_FALLBACK`. Exit 89 means no runner (PC unavailable and the Mac too loaded; the router first retries in 30 s slices for up to `TTE_E2E_RETRY_89_SEC`, default 300, never switching machine; an outer layer in `tools/ci/e2e-retry.ts` then re-runs the whole router after an exit 89, `TTE_E2E_RETRY_89` extra attempts (default 3, 0 disables) pausing `TTE_E2E_RETRY_89_WAIT_SEC` between them (default 120), each attempt printing its own `e2e ran on:` line), 97 PC needs setup. **PC-only switch (default since 2026-12-01):** `--pc-only` or `TTE_E2E_PC_ONLY=1` makes even a short run refuse the Mac: a down PC exits 94 at once unless `TTE_PC_WAIT_SEC` is set (then it waits up to that many seconds), and a stop (Ctrl-C) while down gives 94, not 130; a down PC never falls back to the Mac, whatever the policy; a busy PC queues on its lane (95 only if the lock stays busy), and 96/97 pass through. It beats `TTE_ALLOW_MAC_E2E`, which stays the coordinator's separate force and is unchanged. The last stderr line is `e2e ran on: PC (...)` or `e2e ran on: Mac (fallback: <reason>)`.
- **Commit before `gate:fast` (exit 90, `tools/ci/gate-dirty-tree.ts`):** the PC job tests the committed HEAD. When `git status --porcelain` shows tracked edits or untracked files under `src/`, `tools/`, `tests/`, `docs/` or `.claude/` (`.scratch/` ignored), the PC path prints `gate:fast: commit first` and exits 90 without submitting. A non-main branch whose HEAD equals main gets a warning line only.
- **Down vs busy vs throttled (`tools/ci/pc-probe.ts`, `pc-flag.ts`, `gate-pc-down.ts`):** the probe takes up to 3 ssh tries at 0, 3 and 8 s (`PROBE_BACKOFF_MS`, 45 s budget). When every failed try was only a connection closed, reset or banner drop (sshd refusing extra connections under load; never a refusal or timeout), the state is `busy` with why `ssh-throttled`, not `down`: exit 0, and the router waits or queues as for any busy PC. A refusal, timeout or other failure is `down` (exit 94). A cached `down` or `ssh-throttled` entry is trusted for 15 s (`DOWN_TTL_SEC`) even though an up/busy entry lasts 60 s, and the unreachable flag written by `pc:probe` has the same 15 s TTL (`FLAG_TTL_SEC` in `pc-flag.ts`, kept equal by hand), so one false down blocks `gate:fast` for no more than 15 s. In `gate-pc-down.ts` a cached probe that is newer than the flag and not `down` beats the flag (the PC came back). A down PC is waited out, never replaced by the Mac.
- **Where heavy jobs run:** `tools/ci/offload-routes.json` (validated by `tests/repo/offload-routes.test.ts`).
- **Short-lane hold (`shortHold`, `tools/ci/pc-decide.ts`):** a short job is held (30 s polls) while PC load1 is above `PC_SHORT_MAX_LOAD` (25) or a full run holds the PC, for at most `PC_SHORT_HOLD_MAX_SEC` (600 s), then it is submitted anyway. The 600 s is one budget per router call, shared across its PC retries (the router's single `waited` counter is never reset on a retry); a new `pnpm e2e` call starts a fresh budget. A Mac-eligible `--pc-fallback mac` job is not held by this rule: it takes the busy wait (`pcBusyWaitSec`) and then the Mac.
- **Lane concurrency (pc-lane-concurrency-1220, `tools/ci/pc-lane-concurrency.ts`):** short and unit jobs run beside a full job (full e2e or the reserved hourly gate) while PC load1 is at most `BESIDE_MAX_LOAD` (16) and fewer than `SHORT_UNIT_CAP` (2) other short/unit jobs run (the reserved gate does not count). A unit job takes a second unit slot (`lanes/unit-b` clone, `locks/unit-b.lock`, `tmp/unit-b`, made by `tools/dev/pc-setup.sh`; without the clone the unit lane stays serial) when slot a is busy and at least `SLOT_B_MIN_MEM_MB` (8192) MB is free; the reserved gate always takes slot a and the full lane keeps one holder, so two full jobs never run at once. The router's short hold no longer waits on a busy full lane alone at that load. `admit` is the pure decision, `ADMIT_SH` its job.sh mirror (`tests/repo/pc-lane-concurrency.test.ts` runs both). **Rollback:** `touch .claude/pc-lanes-serial.on` (main checkout or worktree) or `TTE_PC_LANES_SERIAL=1` restores the serial job.sh and the hold.
- **Repeat runs for flake or speed evidence use `--fresh`** (`pnpm e2e -- --fresh <specs>`): it mixes a nonce into the job env so the key differs and the server never reuses the earlier green (prints `e2e fresh: yes (reuse disabled)`); without it a second identical run prints the same job id and times.
- **Short runs queue first (4060 load plan T5, `viaQueue(env, lane)` in `tools/ci/e2e-route-remote.ts`):** a short PC run is also submitted as a raw job to the `cpu-short` lane by default, so identical runs (same tree, same specs, same env) share one job key and dedupe in the job server (a second submitter follows the running or queued job; a green of the same key within `TTE_JOBS_REUSE_H`, default 12 h, is reused). `TTE_E2E_VIA_QUEUE=0` keeps the direct path for both lanes; `=short` opts the full lane out (only the short lane queues) and `=1` opts the short lane out (only the full lane queues). The Mac fallback rules above are unchanged. Server side dedupe, reuse (12 h), the 3 h stale-queue reaper (`TTE_JOBS_STALE_QUEUED_H`) and `gpu:admin cancel` are described in [.claude/rules/gpu-pc.md](../.claude/rules/gpu-pc.md).
- **Short runs hold for a full run (idea e2e-hold-builder-runs-during-full-1222):** before a short job is queued, the router reads the lane status; while `cpu-full` has a running or queued job it prints one `holding short e2e` line and polls every 30 s, at most the router queue wait limit (default 1200 s), then submits anyway. The coordinator override is `TTE_E2E_NO_HOLD_FOR_FULL=1` (an env var, no router flag). The full lane is never held; a failed status query does not hold. Pure decision `holdForFull` in `tools/ci/e2e-route-hold.ts`; test `tests/repo/e2e-route-hold-for-full.test.ts`.
- **Queued full e2e (default since 2026-11-28; opt out with `TTE_E2E_VIA_QUEUE=0`, which keeps the direct lock path and its lane lock and exit 95):** `pnpm e2e --full` submits the run as a raw job (id `raw-<id>`) to the `cpu-full` lane of the GPU job server (`runQueued`) instead of using the direct lock. Full lane only; short runs keep the router. Extra exit codes: 93 lost, 94 unreachable, 95 busy, 97 not set up or version mismatch, 130 cancelled (Ctrl-C cancels the queued job). There is no Mac rerun after any of these. `--pc-detach` leaves the job queued, `--pc-attach raw-<id>` follows it later, `--pc-cancel raw-<id>` cancels it. One-time: run `pnpm gpu:setup` to deploy the new `ctl.py` (without it the run exits 97). Soak evidence (queued vs direct counts, same-sha comparison) was not gathered before the flip; see ideas/done/e2e-queue-default-flip.md.
- **Agents:** run only `@smoke` plus the specs you touched (`pnpm e2e:smoke`), never the full suite; never force a Mac run or rerun a red result on the other machine; copy the `e2e ran on:` line into the report and report exits 89/94/95/96.

### Tiered gate (`tools/ci/gate.ts`)

- `pnpm gate:commit` (T1, Mac, target under 5 min, no browser): lint, typecheck, depcruise, test, test:dom, test:legacy, build, size:check. lint and test run concurrently (buffered output printed in step order, the other is killed on the first failure; eslint caches in `.scratch/eslintcache`, keyed on file content and config; `gate:commit` lints only files changed vs the merge-base with main plus dirty ones, and everything for `--full`, `gate:push`, `--hook` or a change to eslint.config.*, tsconfig*, package.json or pnpm-lock.yaml), the rest in sequence. Fail-fast; `--keep-going`, `--full`, `--force` (ignore a stamp), `--json`, `--no-stamp`, `--hook` (for a pre-push hook: keyed on HEAD, quiet). Exit 0 pass, 1 a step failed, 2 usage or hook refusal.
- Pre-push hook docs-only rule (`.claude/hooks/pre-push-local-ci.sh`): for a plain `git push [origin [HEAD|<current branch>]]` whose range `origin/main...HEAD` (renames split into delete + add) touches only `.claude/`, `docs/`, `ideas/` or `*.md`, the hook runs `pnpm exec vitest run tests/repo` instead of `gate:commit` (many repo tests read those trees), and prints which rule applied. Any other change runs `gate:commit --hook`. The hook no longer runs `gate:push --verify` (owner, 2026-11-20).
- `pnpm gate:fast [--base <ref>]` (**per-merge check since 2026-11-21**, about 20-30 s): lint of the changed files, typecheck, depcruise, the dom project and the core/repo tests affected by the change (`vitest --changed`, base default `HEAD~1`, so run it right after a `--no-ff` merge); when any file under `ideas/` changed it also runs `tests/repo/ideas-links.test.ts` and `ideas-queue.test.ts` by name first (`test:ideas` step). The full `gate:commit` is not run per commit; when it runs instead is in the canonical [cadence table](OPTIMISTIC-CI.md#cadence) (the 02:00 push job still runs it via `tools/ci/nightly-push.ts`).
- **PC offload (opt-in):** `gate:fast --pc` (or `TTE_GATE_FAST_PC=1`; `=auto` only when Mac load1 exceeds the core count) ships the committed HEAD as a unit job to the `cpu-short` lane (`tools/ci/gate-pc.ts`, runs `gate:commit`), prints `gate ran on: PC (job ..) -> exit N`, and falls back to the Mac with `gate ran on: Mac (fallback: ..)` only when the PC is unusable up front (not set up, unreachable); a submitted job that is not run (93/94/97), times out or errors exits with that code (94 for timeout or error), no Mac run (owner 2026-11-29; `--mac` forces the Mac); a red PC result is final. When the failed job's log tail holds an infra signature (`tar: Write error`, `No space left on device`, ssh exit 255) the router also prints `gate infra failure: <signature> (not a test red)` (`tools/ci/infra-failure.ts`; no new exit code, the verdict stays 1); report that as an infra failure, not a red.
- `gate:fast` also runs `tests/repo/no-orphan-game-modules.test.ts` by name whenever the diff touches `src/game/` or `src/ui/` (`MODULE_GUARD_TESTS` in `tools/ci/gate-fast.ts`), so a dark module imported only by tests fails at merge, not on main.
- `gate:fast` always caps its vitest children at `VITEST_MAX_WORKERS=max(2, cores/4)` (an explicit value wins) and runs under `cpu-slot` (at most `TTE_CPU_SLOTS`, default 2, or 3 when the env is unset and load1 < 20, at once), so several builders finishing together do not push load1 over the cap.
- `cpu-slot` exit 76 (`cpu-slot: cancelled, ...; gate not run`): a gate still waiting for a slot is dropped once its branch is already merged into main or listed in `queue.md` (`tools/ci/cpu-slot-cancel.ts`; main itself and a branch still at main's tip never cancel). The gate did NOT run, so 76 is NOT green and must never be read as a pass; the merged or queued commit is covered by the merge queue's own check and the nightly `gate:commit`. Set `TTE_CPU_SLOT_NO_CANCEL=1` to disable the cancel and wait for the slot as before.
- **cpu-slot wait timeout (2026-12-10, cpu-slot-timeout-no-fallback):** exit 75 with the single line `cpu-slot: wait timed out after N s, command NOT run`; the wrapped command did not run and NO fallback runs in its place (the old cpu-fallback typecheck looked like a finished run and contaminated measurements). Never read 75 as a pass, never bypass with `TTE_CPU_SLOT_SKIP=1`; rerun and keep waiting. The wait log also prints `oldest holder: <slot> pid <n> up <m>m (<cmd>)`. `TTE_REQUIRE_FULL_GATE` and `TTE_CPU_FALLBACK_CMD` are now no-ops in cpu-slot.
- **History (cpu-slot fallback, superseded by the bullet above; cpu-slot-fallback-not-a-gate, gate-commit-wait-for-slot-default):** in a builder worktree `gate:commit` waits for a slot (`CPU_BUILDER_LOAD_WAIT_MS`, `loadWaitDefault` in tools/ci/cpu-slot.ts) before the labelled targeted fallback; `TTE_REQUIRE_FULL_GATE=1` makes a passing fallback exit 77 (`GATE_CPU_FALLBACK_NOT_FULL`, tools/ci/mq-rc.ts); `TTE_CPU_LOAD_WAIT=0` opts out. When each check runs: [cadence](OPTIMISTIC-CI.md#cadence).
- **Skip cache (always-5 C3, `tools/ci/gate-cache.ts`):** a green `gate:fast` or `check:builder` is stamped as `fast-<key>.json` / `builder-<key>.json` in `<git-common-dir>/tte-gate/`, keyed by (worktree tree, base tree, kind, toolchain fingerprint: node, pnpm, install state, platform, `TTE_*`/`VITEST_*`/`CI` env, `.oracle/`), max age 12 h. An identical rerun prints `cache hit` and skips; a `gate:commit` stamp for the same tree also satisfies `gate:fast`, a builder stamp never does. Builders run `gate:fast --base main` (and `check:builder` passes its base to a risky `gate:fast`) so the merger's (tree(M), tree(HEAD~1)) can match when main has not moved. `--force` or `TTE_GATE_CACHE=0` bypasses it; `gate:commit`, the PC gate and the nightly never read these stamps (pinned by `tests/repo/gate-cache.test.ts`).
- `pnpm load:check [--cap N]` compares the 1-min load average with the core count (14); builders launched above the cap are limited to 2-3 at once. `pnpm merge:queue <branch> "<subject>"` is the serial local merge (waits while a gate runs on main, auto-resolves additive REPO-MAP/core-index conflicts, runs `gate:fast` unless an opt-in merge switch cuts it to a cheaper check (`postMergeSteps` in `tools/ci/merge-queue-pure.ts`), never pushes).
- `pnpm gate:push` (T2, **optional since 2026-11-20**: not required before a push; run it by hand for a risky change): T1 (reused through its stamp), then `@smoke` plus the specs `tools/ci/touched-specs.ts` selects, run through the e2e router (PC only since 2026-12-01, no Mac fallback). Flags: `--base <ref>`, `--budget <s>`, `--max-tests <n>`, `--dry-run` (selection and router argv, runs nothing), `--verify` (no browser: passes when no e2e-relevant file changed since `origin/main` or a passing push stamp exists). It refuses (exit 2) when `CI`, `TTE_E2E_LOCAL` or `TTE_ALLOW_MAC_E2E` is set or no PC is configured; the router's own exit codes (89, 94, 95, 96) are passed through and never retried. A run counts as passed on router exit 0 or when the router output has a `VERDICT: PUSH OK` line (only P2, known or flaky reds), in which case `gate:push` exits 0 and writes the stamp; BLOCKED, HOLD, NO VERDICT or no verdict line stay failures. Over about 8 min: Bash `run_in_background`.
- Stamps are JSON files in `<git common dir>/tte-gate/` (shared by all worktrees), keyed by tree id (T1) or by a hash of the e2e-relevant blobs in HEAD (T2). `.claude/agent-memory`, `tools/ci/e2e-durations.json`, `tools/ci/long-gate-status.json` and `ideas/brainstorm/long-gate-*.md` do not change a T1 key. A stamp is convenience evidence, not proof; the newest 200 per kind are kept.

### E2E test tiers (`tools/ci/test-tiers.json`)

Every e2e test has a tier: **P0** core flow (boot, menu, World Tour/Versus/online to a result, pause, save integrity; every `@smoke` test), **P1** features (abilities, pickers, Help, Settings, a11y, replay, supers, stages), **P2** polish and edge (screenshots, cosmetic fx, layout at odd sizes, phone, portrait and touch, which is parked: since 2026-11-19 the phone, portrait-play and touch-viewport e2e specs are deleted because the game does not support phones; the touch code and its unit/dom tests stay). Push rule: a new repeating red in a P0 or P1 test blocks the push; a P2 red is recorded (nightly known-red) and does not block.

`tools/ci/test-tiers.ts` exports `tierOf(file, title, tags)` and `loadTiers()`. Resolution order: `@smoke` tag (P0), per-test `overrides` (file plus title substring, first match), `titleRules` ("reduced motion", "phone", "portrait", "touch" drop to P2 unless the file is P0), the per-file tier in `files`, then `defaultTier` (P1). A new spec must get a `files` entry; `tests/repo/test-tiers.test.ts` fails otherwise.

### E2E report (`report.md`)

Every Playwright run through the router also writes, next to the usual reports, `results.jsonl` (one JSON line per test attempt, appended live so a lost job still leaves a partial file) and `report.md` (written at the end). On the PC they land in the job's out dir and are fetched to `.scratch/remote-e2e/<id>/`; on the Mac they go to `.scratch/e2e-report/latest/` (override with `TTE_REPORT_DIR`). After a PC run the router prints the `VERDICT:` line and the report path. Code: `tools/ci/e2e-report.ts` (pure logic) and `tools/ci/e2e-reporter.ts` (the reporter; every hook catches its own errors, so a reporter bug never fails a run). The PC job adds the reporter only when the checked-out sha has the file.

Line 1 is the verdict: **BLOCKED** (a new repeating red in a P0 or P1 test: failed on every attempt, needs retries, so the short lane), **HOLD** (a new P0/P1 red that failed once with no retry, as in the full lane: re-run it alone first), **PUSH OK** (everything else; flaky, known and P2 reds are listed but never block), **NO VERDICT** (the run was interrupted, timed out or ran no tests). Then run details (commit, lane, job, duration, workers, retries), a count table per tier, and for each red: tier, file, title, last step, first error line, trace path, console or page errors when attached, flaky/known/new, a stress command (`pnpm e2e:flake --repeat 20 --grep ...`) and a "what this means" sentence. "Known" means a match in `tools/ci/known-red.json` (same spec file, title contains the entry's text) or a non-done `ideas/` file that names the spec file and the title (or its first 40 characters); anything else is "new". The trace may be missing when the PC fetch size cap dropped it.

### GPU job server (`tools/gpu-queue/`)

`pnpm gpu:submit|status|list|cancel|log|fetch|wait|setup|admin` queue GPU model jobs and CPU worker tasks on the PC through pueue
(`ctl.py` on the PC is the only pueue client; per-session ownership, thermal/RAM watchdog, 14-day retention). Its tests run with fakes
and need no PC: `python3 -m unittest discover -s tools/gpu-queue` (also run by `tests/repo/gpu-ctl-py.test.ts`, skipped without
python3) and `tests/repo/gpu-jobs-cli.test.ts` (fake ssh in `tests/repo/fixtures/fake-ssh.sh`). Full e2e can use it as raw jobs on the `cpu-full` lane (see "Routing e2e to the PC").

## Verifying a red e2e fix

The interactive form of "Fix means verified on main" (CLAUDE.md). Run every step through the e2e router and never rerun a red on the other machine.

1. Classify on the unfixed base: 3 runs of the failing spec. 3 red is deterministic, mixed is a load flake, 3 green is not reproducible (report it, change nothing).
2. Write a one-line root cause from the trace or the code before editing.
3. The fix removes the cause: no `waitForTimeout`, no raw sleeps, no retries or `.skip`; wait on `__TTE__.settled()` or a state predicate.
4. After the fix: `pnpm e2e -- <spec> --repeat-each=5` must be 5 of 5 green.
5. Merge, then run the same specs 3 of 3 green on the merged main through the router.
6. Cap 3 rounds (fix, 5 of 5, merge, 3 of 3), then report needs-human with each round's result. The nightly fix loop has no cap, see "Nightly loop stops".
7. Copy every `e2e ran on:` line into the report; exits 89/94/95/96 are reported, not worked around.

## Optimistic CI and the PC gate

Owed reruns (`tools/ci/owed-reruns.json`): never hand-edit the file (a trailing comma broke `tests/repo/owed-reruns.test.ts`). Clear an entry with `corepack pnpm exec tsx tools/ci/owed-reruns.ts mark-done "<spec>"` or delete it with `... remove "<spec>"`; both rewrite via `JSON.stringify`.

With the opt-in switches in [OPTIMISTIC-CI.md](OPTIMISTIC-CI.md), builders run `pnpm check:builder` (targeted, load-capped) and `merge:queue`
uses a cheap post-merge check instead of `gate:fast`, for risk paths (src/core, goldens, balance, config,
package.json) too; `pnpm pc:gate` runs `gate:commit` on main on the PC on the [canonical cadence](OPTIMISTIC-CI.md#cadence). Off by default.

`pool:check` and `blocked-by` (owner 2026-11-30): `--claim` exits 20 for an idea whose front-matter `blocked-by` names an idea not yet done on main, holds only free text (`owner`, `backend`), or has a last Progress `Blocked:` note. A mixed value (slugs plus free text) is blocked while any named idea is open and unblocked once every named idea is done (the free text is then a note). Test: `tests/repo/pool-check-blocked-by-deps.test.ts`.

Gate fallbacks (owner 2026-11-30): two extra fallbacks, each appending one JSON line `{ts, id, trigger, outcome}` to `~/claudetmp/gate-fallbacks.jsonl` (env `TTE_GATE_FALLBACK_LOG`) when it fires, so the owner can later decide which to remove or improve: `red-classify` (a PC-gate red whose failing entries are all unit/repo specs is re-run once alone through `corepack pnpm exec tsx tools/ci/cpu-slot.ts -- corepack pnpm exec vitest run` on the Mac checkout when HEAD is the tested sha (no cpu-fallback, 10 min cap, whole process group killed on timeout; only exit 0 = flaky and 1 = real), never e2e; verdict `class=flaky|real|unknown` goes into the stored status and the RED notify line), `status-fallback` (`pc:gate status` probe hangs or fails: the last cached state is printed with its age). `pnpm fallbacks:report` counts uses per id; `pnpm fallbacks:selftest` fires both against a scratch dir (fake queue, no PC, no Mac) and exits 1 if one did not fire, work or log. Code: `tools/ci/fallback-log.ts`, `pc-gate-fallbacks.ts`; test `tests/repo/gate-fallbacks.test.ts`.

## Nightly full e2e (PC, launchd)

`tools/ci/nightly-e2e.ts` runs the important-tier e2e (the full suite with `--tier full`) on the PC every night, in two phases so a sleeping Mac cannot lose a run.
`pnpm nightly:submit` (23:00) fetches `origin`, checks out the tip of local `main` (pushed or not; the router bundles unpushed commits, so the safety net covers what is merged even while a push is gated) in the detached worktree `.scratch/nightly-wt` and queues the important tier (P0/P1 specs plus cheap open reds; `--tier full` queues the full suite) on the `cpu-full` lane through the router (`TTE_E2E_VIA_QUEUE=1 ... --full --pc-detach`), recording `pending` with the raw job id. Only after the job is queued (the e2e submit is never delayed or blocked), it runs the precheck: `pnpm install --frozen-lockfile` and `gate:commit` on that tip in the same worktree (no credentials, pushes disabled, 90 min cap, up to ~90 min after 23:00 on the launchd job, which has no timeout), so a red gate is known at 23:00 and not first at 02:00. Result: `tte-gate/nightly-precheck.json` (pass, sha, finishedAt, last 30 output lines on fail); `pnpm nightly:status` prints `precheck gate:commit at <sha7>: pass|FAIL` plus the tail. It never changes the submit exit code (`tools/ci/nightly-precheck.ts`).
`pnpm nightly:collect` (02:00 via the fix loop job) follows that job (`--pc-attach raw-<id>`), reads `results.json` and records `pass`, `red` or `not-run`.
Collect on completion (`tools/ci/nightly-watch.ts watch`, slice 0 of `ideas/done/nightly-red-self-heal.md`): after queuing, `nightly:submit` starts a detached watcher that blocks on `pnpm gpu:wait <raw id>` (a 5 s ssh poll loop, so Mac sleep only freezes it; exit 94 is retried every 60 s up to 14 h) and then runs `nightly-fix.ts collect-and-fix`, so a run that ends at 04:00 is collected at 04:00, not left until the next day (the 02:00 job still runs and keeps retrying until 04:30). Idempotent: one watcher at a time (`nightly-watch.lock`, stale when its pid is dead), the status is re-read after the wait, and collect-and-fix keeps its own lock. Backstop: `pnpm nightly:install` adds `dev.tte.nightly-e2e-watch`, a 15 min interval job that is a no-op unless a run is pending and no watcher is alive. No inbound ssh to the Mac. Test: `tests/repo/nightly-watch.test.ts`; the sleep/wake behaviour is unverified live.
`pnpm nightly:status` prints the result. It refuses to run with `CI`, `TTE_E2E_LOCAL` or `TTE_ALLOW_MAC_E2E` set and never falls back to the Mac.

- Health: every PC job samples `health.csv` (ts, load1, free RAM, GPU, nproc) every 30 s and writes `nproc` to `run-summary.txt`; both are copied into `out/` so they are fetched, and the router prints a one-line load/nproc summary (use it to pick a worker count).
- Status: `<git common dir>/tte-gate/nightly-status.json` (shared by all worktrees; `nightly-history.jsonl` keeps 60 runs, `nightly.log` the output).
  States: `pass`, `red` (failed tests listed by file and title; `unrecorded` = not covered by `tools/ci/known-red.json`, loaded tolerantly by `tools/ci/known-red.ts`: `{"schema": 1, "entries": [...]}`, each entry `{file, titleIncludes, tier, firstSeen, idea, status}` with `status` `open` or `fixed` (fixed entries no longer match); `tests/repo/known-red.test.ts` checks the schema and that every `idea` file exists),
  `not-run` (PC unreachable/busy/not set up/lost/cancelled, exits 93 94 95 96 97 130; nothing was learned, never pass), `pending`.
- A status older than 36 h counts as `not-run`. Stale and not-run only warn here (owner, 2026-11-19), but the clean-night push below does not push on them.
- Schedule: `pnpm nightly:install` renders the templates in `tools/ci/launchd/` into the nightly LaunchAgents (list under "How it runs") in
  `~/Library/LaunchAgents` (paths for the repo, corepack and PATH are filled in at install time, never committed; launchd runs a missed
  job once on wake). `--dry-run` prints them, `--uninstall` removes them.
- Flake slice (opt-in): `pnpm nightly:install --with-flake` adds `dev.tte.nightly-flake` (00:30, `tools/ci/nightly-flake.ts run`), which runs `pnpm flake:hunt` with the minutes left until the 06:30 hard stop (killed then). It skips with exit 0 and one reason line when the PC probe is not `up`, GPU is 80 C or more, free RAM is under 4 GB, or a GPU job runs. It only does a `flake:hunt --dry-run` unless the gitignored file `.claude/flake-nightly.on` exists (or `TTE_FLAKE_NIGHTLY=1`). Test: `tests/repo/nightly-flake.test.ts`.
- Tests: `tests/repo/nightly-status.test.ts` (pure logic), `tests/repo/nightly-e2e-cli.test.ts` (fake runner),
  `tests/repo/nightly-install.test.ts` (template has no host, user path or key). The live submit/attach path is untested until the first real night.

### Nightly fix loop (`pnpm nightly:fix`)

The 02:00 LaunchAgent runs `tools/ci/nightly-fix.ts collect-and-fix`: collect as before (if the 23:00 full run is still pending or the PC is busy/unreachable, wait 20 min and retry until 04:30 instead of skipping the night), then, when the state is `red` with unrecorded failures collected by this run (not stale, and not already handled for that sha), a fix loop (`pnpm nightly:fix [--dry-run]` runs the loop alone; `--dry-run` prints the prompts and commands and launches nothing). Any number of real reds is worked, one at a time, P0/P1 first (no `needs-human` shortcut for many reds). Per failure, rounds of headless `claude -p` (no round-count cap; see "Nightly loop stops" below) in a fresh worktree from `origin/main` (`.scratch/nightly-fix-wt`), each followed by a re-run of that spec only via the router with `--pc` (PC only; exits 89/94/95/96, signals and timeouts stop the loop, no retry). Green means the title really `passed` in the Playwright JSON (not skipped). The claude child is sandboxed: `--restricted` (ignores user, project and local settings, confines file tools to the worktree) with `--strict-mcp-config --safe-mode --permission-prompts none --model sonnet`, file tools only (`--tools Read,Edit,Write,Glob,Grep`, no Bash), deny rules for Edit/Write on `node_modules/**`, `.claude/**` and `.git/**`, `--max-budget-usd 5`, a clean env (no `SSH_AUTH_SOCK`, token or `GIT_*`) with `remote.origin.pushurl` disabled; the PC re-runs and `gate:commit` also run without credentials and with pushes disabled. Residual risk: the re-run, `gate:commit` and the full run execute code from the fixed tree (the allowed `src/` and `tests/e2e/` edits) on the owner's machines, so the allowlist and the diff review are the fence, not isolation; children run in their own process group, killed on timeout. The whole run is capped at 6 h and has a hard stop at 07:00 for a night run (22:00 for a daytime manual run, which keeps the PC free for the 23:00 full run); no round (20 min) or full run (90 min budget) starts that cannot finish before it, deadlines are also checked before the merge steps, and nothing is left running; a lock file allows one run at a time. A claude failure (exit, signal, timeout) is `unfixed` and stops the loop. Outcomes: `fixed` (commit with the Co-Authored-By trailer), `flaky` (green with no code change: a candidate in the report only; known-red acks stay the coordinator's), `needs-human`. After each round every file written since a marker (ignored files included, outside `.git` and `node_modules`) is listed and checked with the diff; reset is `git clean -ffdx -e node_modules`. The diff against the base (including untracked files) is checked in code against an allowlist (only `tests/e2e/` and `src/` outside the forbidden list; `.npmrc`, `public/`, visual baselines and the rest are rejected) with the denylist as a second layer: forbidden paths (`src/core`, `tests/fixtures`, `tests/repo`, all of `tools/`, lint/tsconfig/playwright/vitest/depcruise config, `REPO-MAP.md`, the asset manifest, `package.json`, lockfile, `.claude`, `.github`, credentials), HEAD moves, and added `.skip(`/`.fixme(`/`.only(`/`.fails(`/`.todo(`/`xit(`/`xdescribe(`/`test.fail`/`test.describe.configure`/retries, or removing `expect(` lines without adding any, send that failure to `needs-human`. Verify rounds (no cap since 2026-11-26): each round is a fix pass, then the fix branch F is merged `--no-ff` onto the tested sha T in a detached worktree (M, subject "Merge <what> (nightly-fix)"; conflict-marker grep), the fixed specs are re-run on M (the same-spec rerun, PC only via the router, never the Mac), then `gate:commit` on M (never `gate:push`), then, only when the merged diff leaves the re-run specs, a collateral FULL e2e of M through the router (`run --full --pc-detach`, then `--pc-attach`; unfinished runs are cancelled). A full run counts as verified only when it is complete (not fewer specs than the pre-fix nightly, nothing interrupted, no skipped surge) and has no new red; an incomplete one is `needs-human`, and one that cannot finish before the hard stop leaves the fixes on a local branch. A new red in the same-spec run or the full run (collateral of a fix) is `needs-human`; a red round goes back to a fix pass, until every real red is green on the merged commit and `gate:commit` passes, or the 07:00 hard stop. A red `gate:commit` is `needs-human` with the log tail in the status, nothing pushed. Fixes that never verify stay on the local branch `nightly-fix-kept/<date>` (suffix `-2`, `-3` if the name exists) and are reported `unfixed`.

Push dry run (`pnpm nightly:push --dry-run [--assume-fresh]`, `tools/ci/nightly-push-dry.ts`): runs the real push decision (`pushRoute`, then `pushCleanNight` or the `pushLastGreen` second chance) against current main and prints the verdict and the exact push command it would run. Only `git push --dry-run` is ever built; the runner is an allow list (read-only git and `fetch` run, everything else is stubbed or throws; `GIT_DIR` and friends are stripped); `gate:commit` is NOT run (the WOULD PUSH line says it is assumed to pass), the Pages dispatch and nightly worktree are stubbed. The status files are copied to `.scratch/nightly-push-dry/` of the checkout it runs from (that is where it writes; the real status files are never written). A stale status takes the second-chance route unless `--assume-fresh`; the fix loop for red nights is not run. Tests: `tests/repo/nightly-push-dry.test.ts`.

Landing (`tools/ci/nightly-fix-land.ts`): once M is verified, the merge and fix worktrees are removed and `integrateMain` merges M into the local `main` checkout (`--ff-only` when main is an ancestor of M, else `--no-ff` "Merge nightly fixes <date> (nightly-fix)"). It never touches a dirty tree and writes nothing when it refuses: refusals are CI/`TTE_E2E_LOCAL`/`TTE_ALLOW_MAC_E2E` set, too little time left, main not checked out exactly once in the repo checkout or HEAD not on main, uncommitted tracked changes (including assume-unchanged or skip-worktree files), a git operation in progress, T not an ancestor of main (history changed), a `merge-tree` conflict, conflict markers or forbidden paths in the merged tree. It never resets, forces or stashes, and aborts only a merge it started. Then `pushMerged` pushes exactly M with a plain `git push origin <M>:main` (never forced, never `HEAD`, never another branch) when `landBlockers` is empty (same-spec green, `gate:commit` ok, collateral ok, M integrated, `origin/main` an ancestor of M after a fetch, something to push, before the hard stop), then dispatches the Pages build as the clean-night push does. A partial night (some real red still unfixed) is integrated into local main without a push; a visual change (png, jpg, webp, gif, css or `-snapshots/` files in the merged diff) is merged into local main without a push, for a human to look at first; a post-integration check failure also blocks the push. Afterwards `keepMerged` keeps M on the branch `nightly-fix-merged/<date>` (suffix `-2`, `-3`) and deletes the `nightly-fix/*` source branch only when `rev-parse` proves the new branch is at M and the source is contained in M; a source that is ahead of M survives. If integration is refused, M stays on that branch and the report lists the reasons.

**05:00 slot (second pusher):** `tools/ci/nightly-diagnose-slot.ts` runs `nightly:diagnose` at 05:00; on a red night (exit 20) it runs `nightly-fix.ts run --resume-night`, which takes up the 02:00 run's unpushed sha (spend cap and no-progress rules unchanged, no round cap) and, once green on the merged commit, pushes with the same plain `pushMerged` (never forced) before the 07:00 hard stop. So both the 02:00 job and the 05:00 fix loop can push. The missed-push check (no status tonight, main ahead, origin/main unmoved since 02:00) reads the reflog of `refs/remotes/origin/main`; in a fresh clone (empty reflog) or without origin/main it is skipped with a `WARNING ... missed-push check skipped` stderr line and exit 0 (no false alarm on a clone that never pushes), while status-file checks still run.

The nightly runs no `gate:push`: the re-runs and `gate:commit` run without credentials and with pushes disabled, only `pushMerged` gets the real env. Error text in reports is redacted and stripped of absolute paths. Report: `<git common dir>/tte-gate/nightly-fix-status.json` and `nightly-fix-report.md` (`fixed-pushed`, `needs-human`, `red-unfixed`), also shown by `pnpm nightly:status`. Install or refresh the schedule with `corepack pnpm nightly:install` (the 02:00 job runs `nightly-fix.ts collect-and-fix`; a third 09:00 job, `dev.tte.nightly-e2e-report`, runs the read-only `nightly-fix.ts report` and writes `tte-gate/nightly-morning-report.md`). Tests: `tests/repo/nightly-fix-*.test.ts` (guardrails, sandbox args, fake-runner push path, process-group timeout); the live `claude -p` flags, PC re-run JSON copy and push are unverified until the first real night. See `ideas/done/nightly-fix-loop.md`.

**Nightly loop stops (owner, 2026-11-26: keep fixing until no e2e errors remain).** There is no round cap per failure, no verify-round cap and no many-reds shortcut. The loop ends on: all real reds green on the merged commit with `gate:commit` green (push exactly that merged sha, no force); the 07:00 hard stop (fixes kept on a local branch); a failure with no progress (a round repeats ANY earlier round of that failure: the same normalised diff on the same base, i.e. comments, whitespace and line order ignored, or the same error from the re-run's Playwright JSON with numbers masked: that failure is `needs-human`, the others go on); the per-night spend cap (`NIGHT_SPEND_CAP_USD` in `tools/ci/nightly-fix-logic.ts`, worst case rounds started x `ROUND_BUDGET_USD` = the per-round `--max-budget-usd`; an estimate, not a bill; the count is kept in `tte-gate/nightly-fix-spend.json` by LOCAL date (also the key of the `nightly-fix/<date>` branches), so a second run the same day continues it; a file that exists but cannot be read, or is dated later than today, fails closed (the cap counts as reached and the reason is reported), a missing file is 0; written via temp file plus rename) and each failure's share of it (`PER_FAILURE_SPEND_CAP_USD`, a third; a stuck failure ends `unfixed` and the others go on). A round starts only when a claude round plus a re-run fit before 07:00, and every child timeout is capped at the deadline. A failure whose earlier fix commit is on the fix branch keeps that fix (and its verify target) even if a later pass ends flaky or needs-human; weak-fix rejection; a red `gate:commit`, an incomplete full run or a router stop (89/94/95/96): no push. The interactive "Fix means verified" loop in CLAUDE.md keeps its cap of 3.

A red 23:00 precheck (`gate:commit`) records its failing test names (vitest FAIL lines, tsc error files, at most 20) in `tte-gate/nightly-precheck.json`; `nightly:status` shows them, the fix prompt carries them as "also red at this commit", and a `claude failed` stop becomes `needs-human` with those names in the blocker instead of a bare line (2026-11-29; tools/ci/nightly-precheck.ts).

**Clean-night push** (`tools/ci/nightly-push.ts`): when the collected full run has no new reds (`pass`, or `red` with every failure in `tools/ci/known-red.json`, collected by this run), the 02:00 job skips the fix loop and pushes (since 2026-12-11 main is also pushed at 23:00 and 05:00 through `tools/ci/push-slot.ts --slot 23|02|05`: 23:00 only the precheck-green tip when the PC gate is green at that sha and there is no new nightly red; one attempt per run via the push-main lease; Pages is dispatched only on a real push; LaunchAgent `dev.tte.nightly-push-2300`, installed by `pnpm nightly:install`) local `main` with a plain fast-forward `git push origin <tested-sha>:main` (never forced, never another branch) only if, after `git fetch origin main`: `origin/main` is an ancestor of the commit the 23:00 run tested (`git merge-base --is-ancestor`), that commit is `main` or an ancestor of it (commits merged since 23:00 are untested: they stay local, counted as `untestedLocal` in the status file, and wait for the next night; a tested sha that is not an ancestor still blocks); when the tested run is already contained in `origin/main` (a stale green run, first-chance clean night only), the tip of `main` is gated by `gate:commit` and pushed instead, if it fast-forwards `origin/main`, there is something to push, none of `CI`, `TTE_E2E_LOCAL`, `TTE_ALLOW_MAC_E2E` is set, the hard stop has not passed, and `gate:commit --full --force` passes on the tested commit (full lint, never a stamp hit), run in the nightly worktree `.scratch/nightly-wt` (reset with `git reset --hard <sha>` and `git clean -fd` first, so stray edits or untracked files cannot differ from the pushed tree) (the one the 23:00 submit uses; moved to the tested sha with `checkout --detach --force` plus `pnpm install --frozen-lockfile` when it is elsewhere; never in the main checkout, whose branch and dirty tree are not read, so the push is sha-based; no credentials, pushes disabled; ancestry is re-checked after it). If `nightly-precheck.json` records a failed `gate:commit` for that same sha the night is blocked with that tail and no second run; a failed gate also leaves its full output in `tte-gate/nightly-push-gate.log`. The decision is the pure `cleanPushBlockers`. A new red, a `not-run` or a stale status goes to the fix loop as before. After a successful push it dispatches the Pages build (`gh workflow run ci.yml --ref main`, owner 2026-11-22; best effort, the 14:00 UTC cron stays the fallback). Report: `tte-gate/nightly-push-status.json` (pushed, or the blockers), also in the 09:00 morning report. **Carried-over reds (second chance):** when the fix loop pushed nothing and no earlier run was clean, `pushLastGreen` pushes tonight's tested sha if every unrecorded red was already failing in the previous run (`carriedOverRed`: nothing new broke), through the same preconditions and `gate:commit`. **The second chance never pushes main's tip (2026-11-30):** only a sha with e2e evidence is pushed: the last green run L when origin/main fast-forwards to it, or tonight's tested sha on the carried-over and unrelated-red branches; commits after the tested run stay local. A red counts as unrelated only when nothing the browser loads changed since the last green run (`src/` except unit tests, `public/`, `index.html`), nor the spec, its direct imports or the shared config (`tools/ci/nightly-red-unrelated.ts`). When tonight did not run (PC down, `not-run` or `pending`), nothing is pushed. Tests: `tests/repo/nightly-push.test.ts`, `nightly-push-real-git.test.ts`, `nightly-second-chance-*.test.ts`.

### Nightly runbook (diagnose and fix)

**Tiers (owner, 2026-12-01).** The scheduled 23:00 nightly runs the important tier (`nightly-e2e.ts submit --tier important`: P0/P1 specs plus cheap open reds, budget 4800 s; `budgetSec` in `tools/ci/e2e-nightly-set.json`). The rest tier (`--tier rest`, the remaining files) runs weekly in three shards, Sunday, Monday and Tuesday 10:00 local (LaunchAgent `dev.tte.nightly-e2e-weekly-rest` and its `-d1`/`-d2` twins) (03:00 would sit inside the 02:00 collect retry window until 04:30 and next to the 05:00 diagnose slot; both read the single nightly status file). To run the full suite by hand: `pnpm nightly:submit --tier full` (no `--tier` means `important`), or `pnpm e2e` through the router.

**E2E durations (coordinators).** Before briefing a spec trim, check `ideas/done/*<spec>*trim*` and the spec's `TTE_E2E_*_FULL` rotation (a rotating spec runs short by default), and rank candidates by `sec` in `tools/ci/e2e-durations.json` (refresh it with `pnpm e2e:durations -- --from <results.json> --write`; `--age` shows its age), not by nightly sums, which are inflated by the 4-worker load.

**How it runs.** `pnpm nightly:install` installs these LaunchAgents (labels are pinned against `tools/ci/nightly-install.ts` by `tests/repo/testing-md-launchagents.test.ts`): `dev.tte.nightly-e2e-submit` (23:00, runs `nightly-e2e.ts submit`), `dev.tte.nightly-push-2300` (23:00 push slot), `dev.tte.nightly-e2e-collect` (02:00, runs `nightly-fix.ts collect-and-fix`), `dev.tte.nightly-diagnose` (05:00, `nightly-diagnose-slot.ts`), `dev.tte.nightly-e2e-report` (09:00), the retries `dev.tte.nightly-e2e-submit-retry1` and `dev.tte.nightly-e2e-submit-retry2` (00:15, 01:15), `dev.tte.nightly-e2e-weekly-rest`, `dev.tte.nightly-e2e-weekly-rest-collect` and `dev.tte.nightly-e2e-weekly-rest-retry` (Sunday, with `-d1`/`-d2` twins for Monday and Tuesday), the 15 min `dev.tte.nightly-e2e-watch`, `dev.tte.pc-gate-tick`, `dev.tte.redmain-fix-tick`, `dev.tte.push-deadline-tick` (every 20 min, `tools/ci/push-deadline.ts`: pushes or alarms when origin/main is 20 h old; kill switch `.claude/push-deadline.off`), `dev.tte.disk-guard`, `dev.tte.detect-tick`, `dev.tte.mq-runner` (RunAtLoad and KeepAlive: the serial merge runner `tools/ci/mq-runner.sh`, single-instance lock; `pnpm nightly:install --mq-runner-only` installs just it, `--check --mq-runner-only` verifies it; log `~/claudetmp/mq-runner.log`), and the opt-in `dev.tte.nightly-flake` (`--with-flake`) and `dev.tte.always5-metrics` (`--with-metrics`), installed by `pnpm nightly:install` from the templates in `tools/ci/launchd/` into `~/Library/LaunchAgents/<label>.plist`. Submit works in the detached worktree `.scratch/nightly-wt` (created on first use, then `git checkout --detach --force <sha>`); collect only reads the PC job.

**Where state lives**

| What | Path |
|---|---|
| Latest status | `<git common dir>/tte-gate/nightly-status.json` (`git rev-parse --path-format=absolute --git-common-dir`) |
| Last 60 runs | `<git common dir>/tte-gate/nightly-history.jsonl` |
| Script output (both phases) | `<git common dir>/tte-gate/nightly.log` |
| Collected Playwright JSON | `<git common dir>/tte-gate/nightly-results.json` |
| launchd stdout/stderr | `~/Library/Logs/dev.tte.nightly-e2e-submit.log`, `~/Library/Logs/dev.tte.nightly-e2e-collect.log` |

**Reading the status** (`pnpm nightly:status`, always exits 0; the JSON also has `reason`, `exit`, `rawId`, `ranOn`)

- `pass`: full run finished, no failures (`flaky` may still list tests that passed on retry).
- `red`: finished with failures. `failed` lists file and title; `unrecorded` is the subset not covered by `tools/ci/known-red.json`. Those are the ones to act on.
- `pending`: submitted, not collected. Normal between 23:00 and 02:00 (or until the retries end at 04:30). If it is still pending the next day, collect did not run or could not finish: run `pnpm nightly:collect`.
- `not-run`: nothing was learned, never read it as pass. `reason` says why: `git fetch failed`, `could not prepare the nightly worktree`, `no job id from the router`, `submit failed`, or the router exit code below.
- Exit codes recorded in `exit`: 89 not routed to the PC, 93 PC job lost (closed browser or `state lost`; also what an overlapping run can cause), 94 PC unreachable, 95 PC busy, 96 frames stall (the PC frame preflight failed; `nightly:status` prints it as "PC refused the job"), 97 PC not set up (run `pnpm gpu:setup`), 130 cancelled. Any other code shows as `router exit N`; 0 or 1 without a `results.json` shows `no results.json`.
- **Stale:** a status whose `finishedAt` (or `startedAt`) is over 36 h old prints `STALE` and counts as `not-run`. It means a night was missed (Mac asleep or off, agents not installed, submit never reached the PC). Only a warning here, but the clean-night push does not push on it.
- `nightly-e2e.ts` exits 2 (and runs nothing) if `CI`, `TTE_E2E_LOCAL` or `TTE_ALLOW_MAC_E2E` is set in its environment. There is no Mac fallback by design.

**Diagnosis commands**

```sh
corepack pnpm nightly:status                                  # what was recorded, with stale warning
tail -n 60 "$(git rev-parse --path-format=absolute --git-common-dir)/tte-gate/nightly.log"
tail -n 40 ~/Library/Logs/dev.tte.nightly-e2e-submit.log ~/Library/Logs/dev.tte.nightly-e2e-collect.log
launchctl list | grep tte                                     # loaded? (second column = last exit status)
launchctl print gui/$(id -u)/dev.tte.nightly-e2e-submit       # schedule, program, last exit
launchctl kickstart -k gui/$(id -u)/dev.tte.nightly-e2e-submit   # run it now (same for -collect)
corepack pnpm pc:probe                                        # PC health, load, whether a full run holds it
corepack pnpm gpu:status                                      # job server queue; gpu:log shows a job's output
```

`launchctl kickstart -k` restarts the job if it is already running; `pnpm nightly:submit` and `pnpm nightly:collect` run the same code in the foreground when you want to watch it.

**Fixes for the common failures**

- **`not-run`, `PC not set up` (97) or `no job id from the router`, or the router says it would run locally:** `git config tte.remote` is missing in the checkout that launchd runs (worktrees do not always inherit it). Set `git config tte.remote <ssh-alias>` in the main checkout (never write the host, IP, user or key into the repo), then `pnpm gpu:setup` if the job server is missing, then kickstart submit.
- **`PC unreachable` (94) or `PC busy` (95):** run `pnpm pc:probe`. If the PC or its WSL has gone idle or asleep, wake it with `pnpm gpu:status`, then retry. If another session's job holds it, wait: never kill another session's job. The status stays `not-run`; kickstart submit once the PC is free, then collect.
- **Mac asleep at 23:00:** launchd runs a missed calendar job once on wake, but that can be late and the Mac is also needed at 02:00 for collect. The job lives on the PC, so a late collect is fine (`pnpm nightly:collect`). To keep the Mac awake overnight use System Settings, Battery (or Energy) "prevent automatic sleeping on power adapter", or run `caffeinate -i -t 28800 &` before leaving; `pmset -g log | grep -i -E "sleep|wake"` shows what the Mac did.
- **Owner-run sleep check for the watcher (daytime, about 10 min, not automated):** (1) queue or pick a long run so `nightly-watch.lock` is held (`pnpm nightly:status`; any long cpu-lane job works), (2) `pmset sleepnow`, leave the Mac asleep about 10 min, wake it, (3) read `tail -n 40 "$(git rev-parse --git-common-dir)/tte-gate/nightly-watch.log"` and confirm the watcher resumed (polling continues, no `collect-and-fix` line before the job really ended). `gpu:wait` retries unreachable polls for `TTE_JOBS_UNREACHABLE_MS` (default 15 min), so a 10 min sleep must not end it. If `gpu:wait` exits 1 after the post-wake ssh failure, file a fix against `tools/gpu-queue/jobs.ts`. Idea: `ideas/done/nightly-watch-sleep-manual-check.md`.
- **Stale lock (a router or PC job lock left from a killed run):** `pnpm pc:probe` and `pnpm gpu:status` show whether a job is really running. If nothing is running and submit keeps reporting busy or refused, cancel only your own dead job through `pnpm gpu:cancel`, and see [.claude/rules/gpu-pc.md](../.claude/rules/gpu-pc.md) for the exit codes. Do not delete files on the PC by hand.
- **Dirty or broken `.scratch/nightly-wt`** (`could not prepare the nightly worktree`): it is a throwaway detached checkout. From the repo root run `git worktree remove --force .scratch/nightly-wt` (or, if git no longer knows it, `rm -rf .scratch/nightly-wt && git worktree prune`), then kickstart submit, which recreates it. Never edit files in it.
- **Agents missing or wrong path (repo moved, corepack changed):** `pnpm nightly:install --dry-run` prints the rendered plists, `pnpm nightly:install` (re)installs them (it boots out the old ones first), `pnpm nightly:install --uninstall` removes them (`--dry-run` with it only prints). Paths for the repo, corepack and `PATH` are fixed at install time, so reinstall after moving the checkout or upgrading node.
- **`pending` forever:** the PC job may be gone. Run `pnpm nightly:collect`; if it records `not-run` with 93, treat the night as lost and resubmit with `pnpm nightly:submit`.

**After a red night.** Every failure is fixed or recorded in `tools/ci/known-red.json` (with an `ideas/` file) before the next push; the full push rule, the single re-run and the `pnpm e2e:flake` stress run are in "Pushing after a full run" above. A `not-run` or stale night is not a verdict: re-run it, do not treat it as green.
