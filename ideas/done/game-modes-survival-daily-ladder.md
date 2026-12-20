---
status: done
added: 2026-11-16
sim: yes (modifiers need SIM_VERSION bump) | size: large
priority: medium
---

# More game modes: survival, daily challenge, ladder

Goal: add Survival (endless run with carried-over health), a Daily Challenge (fixed seed and modifiers per date, shareable result) and a ladder, alongside the existing Archon-style board mode ideas.

Why: replay value beyond Play, Versus and Online. See [archon-board-layer](../done/archon-board-layer.md), [wow-arena-ladder-seasons](../done/wow-arena-ladder-seasons.md), [tour-ladder-roster-pin](../done/tour-ladder-roster-pin.md).

- Size: L (each mode M; the board mode L).
- Dependencies: seeded sfc32 streams already exist; modifiers that change the sim need a SIM_VERSION bump and are one agent at a time. Player-facing names must avoid Classic, Arcade, ruleset and Capture.
- GPU-suitable: no (menu art stills only, optional).
- Owner-gated: no. Owner (2026-12-17) delegated the design to the coordinator. Decision: Daily Challenge, Survival and Ladder live in a Challenges card inside World Tour (button on the picker and the resume card); no sixth menu entry. Slices: tour-arena-extract, tour-challenges-daily, tour-challenges-survival, climb-model-and-record, tour-challenges-ladder, versus-drop-daily-survival, daily-twist-inputs, daily-twist-sim (only sim slice, optional).

Progress: 2026-12-10 daily-challenge-seed-helper: pure `dailyChallenge(dateUtc)` and `dailyShareLine` in src/game/app/daily-challenge.ts (see [done](../done/daily-challenge-seed-helper.md)); not wired, no menu entry, no sim modifiers. Idea stays open.
Progress: 2026-12-10 daily-challenge-best-record: local best-result store in src/game/platform/daily-challenge-record.ts (see [done](../done/daily-challenge-best-record.md)); not wired. Idea stays open.
Progress: 2026-12-10 daily-challenge-best-line: `dailyBestLine` and `saveDailyResult` in src/game/app/daily-best-line.ts (see [done](../done/daily-challenge-best-line.md)); not wired. Idea stays open.
Progress: 2026-12-17 tour-challenges-ladder: `#tourLadder` in the World Tour Challenges card plays the climb on the lead hero 1v1 (rung and season foe from climb-model, rung kept in climb-record); no sim change. Remaining slices: versus-drop-daily-survival, daily-twist-inputs, daily-twist-sim. Idea stays open.
Progress: 2026-12-17 daily-twist-inputs: pure `dailyTwist(date)` in src/game/app/daily-twist.ts (5 twists over AI level and handicap, always winnable); label shown in the Daily card line and applied in `dailyFight`; no sim change. Remaining: versus-drop-daily-survival, daily-twist-sim. Idea stays open.
- DONE slice: versus-drop-daily-survival (merge 188e5cd9f; src/game/app/arcade-versus.ts drops Daily and Survival, see src/ui/screens/arcade-versus-form.dom.test.ts).

## Outcome

Daily Challenge, Survival and Ladder ship in the World Tour Challenges card (src/ui/screens/tour-challenges.ts, tested in src/ui/screens/tour-challenges.dom.test.ts); the daily twist over AI level and handicap is pinned by src/game/app/daily-twist.test.ts. The optional sim twist moved to [daily-twist-sim](../brainstorm/daily-twist-sim.md).
