---
status: done
added: 2026-11-12
priority: medium
---

# Handicap and concede

Source of the idea: Archon II. Choose sides, random side, handicap (extra magic or life for the weaker player); the AI concedes a hopeless fight. Handicap is a good Versus option for mixed-skill players.
## Progress
2026-11-29 read-only gap audit (docs only, no sim edits; sim hold on). Status stays `idea`. Finding: the arena already has a sim lever for a handicap, so slices A and B need no `src/core` edit.
### Gap table
| Piece of the idea | State | Evidence | Kind |
|---|---|---|---|
| Extra life or damage for the weaker side | partial (sim lever exists, no UI) | `src/core/rules/progression.ts:41-59` `combatantStats` divides team 0 health, damage and heal by `difficulty`; `src/core/sim/match.ts:58` passes `setup.difficulty` and `:85-87` feeds it into Arcade `maxHp`; `src/game/app/arcade-setup.ts:60` hardcodes `difficulty: 1`. `<1` buffs team 0, `>1` weakens it, so one number covers either side | game layer (core untouched) |
| Handicap choice in Versus | missing | the options strip has only Who plays, Team, AI level, Arena (`src/ui/screens/arcade-versus.ts:175-197`); `ArcadePick` (`src/game/app/arcade-pick.ts:36-59`) has no handicap field | presentation |
| Extra magic for the weaker side | missing | no mana or magic resource in `src/core` (see `archon-magic-resource.md`) | sim |
| Choose sides | partial | join-in restarts on the same seed with the human on the AI side (`src/game/app/arcade-versus.ts:302`); no side pick in the picker (player is always team 0 against the AI) | presentation |
| Random side | missing | no code path; seed already picks the stage | presentation |
| Concede in local or AI Versus | missing | pause dialog offers Resume, Restart, Tester options, Quit to menu only (`src/game/a11y/pause-dialog.ts:62-73`); Quit gives no result. Story tour has "Give up" (`src/game/app/tour.ts:159`) | presentation |
| Concede in Online | exists | `SessionPacket` forfeit flag `src/core/net/packet.ts:12`, `session.ts:200` `forfeit()`, status text `online-quick-model.ts:81`; no player-facing button found outside the net layer | shipped |
| AI concedes a hopeless fight | missing | no hit in `src/core/agents` or `src/game/app`; AI only reads `hp/maxHp` for kit decisions (`scripted-ai/arcade.ts:338`) | game layer, design needed |
### Follow-up slices
- DONE slice A (merges 75fdb2943, f5e4b6a79; sim no, READY BRIEF, presentation plus game layer): Versus "Handicap" option, local two-player and against the AI only (never Online: both peers must agree the setup).
  - Goal: a radio group "Handicap" with None, Player 1 +25 %, Player 1 +50 %, Player 2 +25 %, Player 2 +50 % (in AI mode "You" and "Computer"); maps to `setup.difficulty` (1, 0.8, 0.667, 1.25, 1.5; P1 is team 0, `<1` buffs it). Default None keeps today's setups byte-identical.
  - Files: `src/game/app/arcade-pick.ts` (optional `handicap` field, parse/validate), `src/game/app/arcade-setup.ts` (`difficulty` from the pick, constants in one place), `src/ui/screens/arcade-versus.ts` (choice row, same `select` + radio pattern), matching `*.test.ts` and one dom test; `docs/REPO-MAP.md` only if a new file is added (single holder).
  - Tests: `arcadeSetup` unit test (default 1, each option value, hp of the boosted hero higher by the expected floor in `createMatch`); pick round-trip test; dom test that the radios exist and the select value flows to the pick; existing arcade-setup goldens untouched.
  - Acceptance: `gate:fast` green; `pnpm e2e:smoke` plus touched versus specs; no file under `src/core`, no golden or baseline change; labels avoid the words Classic, Arcade, ruleset, Capture; screenshot of the options strip.
- DONE slice B (merges 2b7a0a7f5, d20d2a258, b272e8b8c; sim no, READY BRIEF, presentation): Give up in the pause dialog for local and AI Versus.
  - Goal: a "Give up" button in `pause-dialog.ts` (new `opts.onConcede`, shown only for Versus), ending the match as a loss for the pausing side and going to the existing results screen (Rematch and Menu available), unlike Quit to menu.
  - Files: `src/game/a11y/pause-dialog.ts`, `src/game/app/arcade-versus.ts` (wire to the existing `ArcadeResult` path with outcome `lose`; in local play the side that pressed it loses), their tests; no sim result is invented, so the playtest replay is not recorded as a win.
  - Tests: dom test for the button (present in Versus, absent in tour and tester), result screen shows the opponent as winner; keyboard focus order stays Resume first.
  - Acceptance: `gate:fast` green; `pnpm e2e:smoke` plus the pause spec; confirm first how the result is built from the sim (`arcade-versus.ts` results path); if it needs a sim winner input, stop and re-mark sim yes.
- DONE slice C trigger (branch archon-handicap-and-concede-trigger, `src/game/app/ai-concede.ts`, pure `createConcedeWatch`, not wired). OPEN slice C remainder (sim no for the trigger, blocked on B plus a design call): AI concedes when hopeless (for example own team under 10 % life and the opponent over 70 % for N seconds in the last round); reuses B's results path; threshold constants in one module with a unit test. Choose-sides and random-side picker options (presentation, small) can ride with it or be their own slice. Handicap of extra magic needs the sim slot (`archon-magic-resource`) and is not part of A to C.
- DONE slice C reading: branch archon-concede-view-reading, pure `concedeReading(view, aiTeam, ms)` in `src/game/app/ai-concede-reading.ts` feeds `createConcedeWatch` (team life % with bench and dead, deciding-round flag); not wired. OPEN wiring: feed it from the Arena and route a latched concede to the Give up results path.
- 2026-11-29 slice B: Versus picker has a Handicap choice (Even / You up / Foe up) over the pick `handicap` field; hidden in two-player mode. Dom test in arcade-versus-form.dom.test.ts. Slice A is on branch archon-handicap-a.
- 2026-11-29 slice C (Give up button, branch archon-concede-c): pause dialog gets "Give up" (`onConcede`, wired via `ArenaLaunch.onConcede` to `arcadeLaunch`, which reports a `lose` ArcadeResult with no replay, no sim change). Local two-player shows "Player 2 wins!". Dom test in pause-dialog.dom.test.ts.
- 2026-11-29 slice D (confirm before Give up, branch archon-concede-d, based on archon-concede-c): first click arms the button ("Really give up?"), second concedes; reopening the dialog disarms. Dom test in pause-dialog.dom.test.ts.

- DONE slice: wired concede (branch archon-handicap-and-concede): opt-in `aiConcede` on ArcadeLaunchOptions, `mountAiConcede` in ai-concede.ts; vs-AI only, reports a win with no replay.

**Closed 2026-12-09 (owner: brainstorm list must shrink):** dropped, not needed for the Dec 31 release (release-cut plan, DROP list). Reopen by moving back to ideas/brainstorm/.
