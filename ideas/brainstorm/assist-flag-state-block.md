---
status: idea
priority: high
added: 2026-12-16
sim: yes
size: S
---

# assist-flag-state-block

Goal: slice S6 of mvc-variable-assist. Add the dark `yAssist` flag and the zero-length-when-off `SimState.assist` block. Hash-neutral: every golden, classic-hash-pins and arcade-moves-coverage stay identical; SIM_VERSION stays 166 (precedent bc9725fa0 withWeather, withSummons, xTrainingHitStun); the bump belongs to S17b go-live. Commit says "dark, hash-neutral, no SIM_VERSION bump". Correction to the chain doc: `yAssist` sorts last at index 12, `flagBit('yAssist') === 4096`, bits 13-15 stay free.

Decisions (coordinator, autonomy): no bump; AssistEnd and event kinds 90-92 added now, nothing emits them, kinds SILENT; variant stored per entity, written at spawn in spawnTeam; keep pressTick (ArcadeT slots 5-15 are full); Classic stays empty even with yAssist on.

Layout (state.ts): AssistE = { variant: 0 }, ASSIST_E = 1; AssistT = { readyAt: 0, assistant: 1, phase: 2, phaseUntil: 3, pressTick: 4 }, ASSIST_T = 5; AssistPhase = { none: 0, entering: 1, staying: 2 }; ASSIST_TEAM_BASE = MAX_ENTITIES * ASSIST_E (64); ASSIST_LENGTH = ASSIST_TEAM_BASE + TEAM_COUNT * ASSIST_T (74). Allocate `arcade && assist ? ASSIST_LENGTH : 0`; append `s.assist` last in stateArrays. assistant = entity id + 1 (0 none). Times are ticks from `now(s)`.

Files: src/core/flags.ts (:63, :80, :150), src/core/sim/state.ts (:173-202), src/core/sim/world.ts (:16), src/core/sim/match.ts (:114, spawnTeam ~:67, Roster comment :21-28), src/core/sim/alloc.ts (:10), src/core/sim/events.ts (:26, kinds 90-92 assistCalled/assistCast/assistEnded, fix comment on line 1), src/core/sim/sim-property-kit.ts (:52 `yAssist: fc.constant(false)`), src/core/data/arcade.ts (:134 add `AssistEnd = { left, hit, koSwap, roundReset }` next to RunEnd), docs/ARCHITECTURE.md (:210 "59..89" to "59..92", block list ~:100; pinned by tests/repo/arch-loop-numbers-doc.test.ts), src/game/audio/arcade-cues.ts (:75-100, three SILENT), src/game/audio/arcade-audio.test.ts (three null rows), src/core/version.ts (unnumbered note near :453), src/core/flags.test.ts (:30-45), new src/core/sim/systems/arcade/assist-state.test.ts. snapshot.ts and hash.ts need no change (they loop stateArrays). Do not touch ARCADE_MASK, Cmd bit 17, CMD_MAX (S7). Reword stale comments in data/arcade-assist.ts:1-6 and systems/arcade/assist.ts.

Test: flags.test.ts updated list ends 'yAssist', bit 4096 (fails without the change). assist-state.test.ts (model on ambient-weather-step.test.ts): zero length for Classic (flag on or off) and Arcade flag off; ASSIST_LENGTH for Arcade flag on; roster variants per character; one changed int changes the hash; SnapshotRing round trip; 300 combat ticks identical flag on vs off (all arrays except world and assist); clearSlot zeroing. `git diff --exit-code tests/fixtures`.

Acceptance: 15 goldens, classic-hash-pins, arcade-moves-coverage unchanged; watch match.test.ts:47 all-flag loop runtime (16384 createMatch); gate:commit green; determinism-reviewer pass. Takes the single sim slot; blocked by the not-pushed-night hold until the nightly e2e passes.
