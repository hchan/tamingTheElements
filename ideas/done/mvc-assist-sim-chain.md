---
status: done
added: 2026-12-14
sim: yes (SIM_VERSION bumps; new flag yAssist; goldens)
blocked-by: assist-s16-balance-measure-1219
priority: medium
Owner-gated: no
---

# Variable assist sim chain (S5-S9, S12, S14-S17)

Plan: FUN-DESIGN 2.31b (parent idea `mvc-variable-assist`).

Serial, single sim slot, each a risk row (`gate:commit` in the worktree first); determinism-reviewer on every `src/core` slice. S7 and S9 are Opus builds.

- S5 cast-as refactor: `castSelfAs`/`castMeleeAs`, goldens byte-identical.
- S6 `yAssist` flag (sorts last, so no flag bit shifts and the Arcade goldens stay identical; no golden re-record here) + `SimState.assist` block + events 90-92; SIM_VERSION bump.
- S7 bit 17, `assistStep` in the swap slot, `SwapBlock.assisting`. S8 cast at entry, rest pause, round reset (built dark: `ideas/done/assist-entry-cast-leave.md`). S9 hittable assistant (x1.5, 1 HP floor).
- S12 AI rules (Easy never). S14 input binding (first free key of F, G, Q, T, C since 4 is Tag 2; pad right-stick flick since RB is Dash) and launcher sets `yAssist`.
- S15 HUD view (real-game screenshot). S16 balance measure 2v2/3v3 x 64 seeds. S17a `arcade-assist` golden. S17b go-live: `ASSIST_ENABLED` true, 2v2 baseline re-record, PC e2e.
- Parallel read-only views once S6 lands: S10 `view-assist.ts`, S11 `observation-assist.ts` (REPO-MAP is shared: serialize).

acceptance: Classic hashes unchanged throughout (`classic-hash-pins`); each slice adds a test that fails without it.

- 2026-12-17: blocked-by cleared (owner removed the NOT PUSHED sim hold, 29aef5aaf); stale-night-hold-blockers-1217.
- 2026-12-19 S15 Progress: done, nothing left to build (assist-s15-hud-view-1219). Chip view `src/game/hud/assist-indicator.ts:43`, slot model `src/game/hud/assist-slot.ts:27`, fed from `Arena.ts:404` and drawn at `Hud.ts:266`, behind `?ff=assist`; unit tests `assist-indicator*.test.ts`, `assist-slot.test.ts`; real-game spec `tests/e2e/assist-hud-shot.spec.ts` re-run on the PC, 1 passed (shot: both chips "ASSIST ok" under the bars, no overlap).
- 2026-12-23 S12 Progress: built dark (assist-s12-ai-rules-1223). `scripted-ai/arcade-assist-call.ts`, knob `ARCADE_AI_ASSIST_ON` false, `ArcadeView.assist`; tests `arcade-assist-call.test.ts`, `observation-assist-view.test.ts`, `tests/repo/arcade-assist-ai-dark.test.ts`. Per-kind trigger left to assist-s12b-kind-trigger-1223.

- Progress 2026-12-23 (audit, brainstorm-stale-progress-1223): the slice list above is mostly built, dark behind `yAssist` / `ASSIST_ENABLED = false` (`src/core/data/arcade-assist.ts:9`). Done on main: S12 AI rules (assist-s12-ai-rules-1223) and its per-kind trigger (assist-s12b-kind-trigger-1223, which the S12 line above still lists as left), S14 input binding (assist-input-binding, mvc-assist-launcher-roster), S15 HUD, S17a golden (assist-yassist-golden-1223, assist-golden-script-1223 generator), plus assist audio, fx, Guide card, online-off and the no-hyper-chain-during-assist rule. S16 2v2 64 seeds is NO-GO (zephra +5.2, ishimi +5.1, dbdb5366b; see assist-s16-balance-measure-1219.md). The hit-interrupt golden case is done ([assist-golden-hit-interrupt-1223](../done/assist-golden-hit-interrupt-1223.md)).

## Next step (2026-12-25)

One step is left: S17b go-live (`ASSIST_ENABLED` true, SIM_VERSION bump, goldens, 2v2 baseline re-record, PC e2e). The balance bar is met in 2v2 and 3v3 ([assist-s16-balance-measure-1219](../done/assist-s16-balance-measure-1219.md)).

Measured again with the Guard feint on, 2v2, two seed bases: still GO, largest change quarrak -2.4 pp ([team-moves-together-measure-1226](../done/team-moves-together-measure-1226.md)).

## Outcome

Done 2026-12-27 (S17b, assist-golive-1227). The partner assist is live at SIM_VERSION 183 in team fights against the computer.

- Switches: `ASSIST_ENABLED` and `ARCADE_AI_ASSIST_ON` are true; the launcher sets `yAssist` only for team fights against the computer.
  Online, 1v1 and local two-player never set it. The `?ff=assist` flag is gone.
- Goldens re-recorded (header line in all of them; `finalHash` changes only in the three `arcade-roster24` AI replays, plus the new
  `arcade-assist` replay). Classic hashes unchanged. Arcade 2v2 balance baseline re-recorded on the PC.
- Tests: `tests/repo/arcade-assist-ai-dark.test.ts` (now live, name kept), `tests/repo/magic-live-switch-tools.test.ts`,
  `tests/e2e/assist-hud-shot.spec.ts`.
- Not done: no action-bar slot and no in-fight key hint ([assist-in-fight-key-hint](../brainstorm/assist-in-fight-key-hint.md)).
  A pad player cannot pick Tag 2 in a team fight against the computer (the right stick flick calls the partner).
- Baseline at 183 (8 seeds, PC job `raw-20261227-073753-unit-aadbff`, measurement): every hero is within 38.0 to 60.3 %, inside the
  35 to 65 % band. Largest moves against the 182 baseline: cyclonius +11.9 pp, fiara -11.4, ishimi +9.8, ouroth -8.2, kindrel -6.5,
  umbrel +6.0. These are 8-seed samples (184 pairing games per hero); the 64-seed S16 run is the GO measurement.
