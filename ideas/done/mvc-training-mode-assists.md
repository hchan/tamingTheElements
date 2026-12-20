---
status: done
added: 2026-11-12
sim: no (training UI and replay tooling) | size: medium | blocked-by: mvc-variable-assist
priority: medium
---

# Assist and team training

Source of the idea: Marvel vs Capcom 2. Training mode records and replays a dummy assist; shows frame data for assists and team hyper. Ties to the sf-training-mode idea.

## Progress

- 2026-11-29: model slice done in `src/game/app/training-panel-model.ts` (clip slot: record, stop, clear, text, playback fallback). Open: panel rows and wiring to `ClipRecorder`, assist frame data, team hyper readout.

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- Shipped later (see the 2026-12-10 and 2026-12-11 notes): assist frame data and team hyper readout.

## Progress (2026-12-10, mvc-training-assist-frame-data-slice)

- Done: `assistFrameData(hero, rules)` in `src/game/app/training-frame-data.ts` (startup unknown, active = stayTicks, recovery = ASSIST_COOLDOWN_TICKS; undefined while ASSIST_ENABLED is false). Not wired into the panel. Open: team hyper readout.

## Progress (2026-12-10, training-assist-row-wire)

- Done: `assistRowFor(pick, rules?)` in `src/game/app/training.ts` (the call comes from the off-field partner, FUN-DESIGN 2.31) feeds `panel.setAssistFrameData` once after the session starts, from `DEFAULT_PICK` (no partner, so the row stays hidden today; also hidden while ASSIST_ENABLED is false). Open: team hyper readout.

## Progress (2026-12-11, mvc-training-clip-rows)

- Verified already shipped: clip rows (`clipRowsFor` in `training-panel-view.ts`, real buttons so keyboard-operable) and the `ClipRecorder` wiring (`createClipController` in `training-clip.ts`, hooked in `training.ts`), with unit (`training-clip.test.ts`), dom (`training-panel-view.dom.test.ts`) and e2e (`tests/e2e/training-clip.spec.ts`) cover. No code change needed. Open: team hyper readout.
## Progress (2026-12-11, mvc-training-team-hyper-row)
- Done: `teamHyperFrameData(rules)` in `src/game/app/training-frame-data.ts` (startup n/a, active = chain window, recovery 0; undefined when disabled), `panel.setTeamHyperFrameData` and the `frameDataTeamHyper` row, wired once in `training.ts` (`teamHyperRules` option). The default rules are OFF because `DELAYED_HYPER_*` is not exported through `@core/index` (see `ideas/done/delayed-hyper-core-export.md`), so the row is hidden in the real game. Open: switch the default to the core data once that export lands; then move this idea to done.

Closed 2026-12-19: shipped in 67201957a
