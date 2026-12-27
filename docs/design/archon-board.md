# Strategic board between fights (design, first slice)

Status: slices A to H are built (see the Status column in Slices); I (online turns) is open. No fight sim edit. Source idea: [archon-board-layer](../../ideas/done/archon-board-layer.md); epic
[archon-board-game](../../ideas/epics/archon-board-game.md). The rules sheet, paper simulation and GO verdict already live in
[FUN-DESIGN.md](../FUN-DESIGN.md) section 2.30 (script `tools/sim/board-paper.ts`); this file turns them into a build plan and does not
repeat the numbers. Owner pre-approved design and balance; numbers here are first drafts for playtest.

Player-facing words: World Tour, Versus, Online, Settings, Help, Snag. Never show Classic, Arcade, ruleset or Capture. The board has no mode
name: it is an option inside World Tour and Versus.

## Where it lives

| Entry | Board |
|---|---|
| World Tour | Optional "Board" tour: the tour map ([FUN-DESIGN.md](../FUN-DESIGN.md) section 2.18, model in `src/game/app/tour-model.ts`) is replaced by the board; the Void final boss is the Nexus fight. The ordinary eight-fight ladder stays the default. |
| Versus | A "Board" toggle on the team-select screen: two humans, or one human against the AI (the AI waits for `archon-board-ai`; until then Versus board is two humans on one keyboard or two pads). |
| Online | Not in the first slice (needs a turn message in the protocol, see Slices). |

No new top-level menu entry; the five-entry menu is unchanged.

## Board

- 9 by 9 squares in five concentric bands from the edge in: Earth, Water, Air, Fire, then one Void square (the Nexus) in the centre.
  Square counts per band (32, 24, 16, 8, 1) are in section 2.30.
- The band of a square is the stage of any fight on it: fire square gives a fire stage with fire patches, and so on (stage patch rules are
  [FUN-DESIGN.md](../FUN-DESIGN.md) section 2.15). The Nexus gives the plain Void backdrop with no patches.
- Move-to-fight: moving a piece onto an enemy piece starts one fight between those two heroes, 1v1, on that square's stage. The winner
  keeps the square. Board health carries over on the board only: every fight starts at full health (rules in section 2.30). Fights
  reuse the existing round and match flow unchanged.
- Own-element squares heal their piece at the start of its owner's turn (section 2.30).

## Input: keyboard and gamepad only

Cursor model, no pointer needed (pointer may be added later, never required):

| Action | Keyboard | Pad |
|---|---|---|
| Move cursor on the grid | Arrow keys or WASD | D-pad or left stick (stepped, one square per press, repeat after 250 ms) |
| Pick up or drop a piece | Enter or Space | A |
| Cancel | Escape | B |
| Show reach of the piece under the cursor | R | Y |
| Concede (confirm twice) | Backspace | Select |
| Leave for the menu | Escape with nothing selected | Start with nothing selected |

Rules for presses:

- Escape with a piece selected only drops the selection. It does not leave during the split flash, while a fight is pending, or while
  a result card is up; a fight keeps its own pause menu.
- Concede: the first press only asks ("Press Backspace again to give up.", or Select on a pad). A second separate press within
  4 seconds gives up; any other action, or the 4 seconds running out, drops the question.
- A key auto-repeat never counts as a press (a held direction still steps), and neither does a button held through a fight.
- The press that closes a result card does nothing else.

## Fight card, end card and saving

- After a fight the card names the winner, the stage, who is out and the health left; a key closes it after 0.3 s, or it closes by
  itself after about 8 s. The caption and live region say "Durrok beats Lavax, 82 health left."
- The end of a game (wipe, Nexus, round limit, give up) shows a card with who won and why, after the fight card if a fight ended it.
  Enter, Space or A starts a new game on a new seed; Escape or B goes to the menu. It never closes by itself, ignores the first 0.3 s
  and every other key, and the press that ended the game chooses nothing. A round-limit tie is about each team's total health.
- Saving (`src/game/app/board-save.ts`): after every completed move by either side and before a fight, so leaving mid-fight returns
  to the board before that contest, same side to play, same fight seed. A finished or conceded game is forgotten.
- Starting the Board from Versus resumes a saved unfinished game and says the round and whose turn it is; a finished or unreadable
  save counts as none. Test builds: an explicit `?seed=` never reads the save (it does write it), and `?ff=boardDemo` always starts
  a new game. Storage that is missing or refuses never stops play.

Legal destination squares are outlined (shape plus colour, not colour alone). The cursor never lands off the board and skips nothing
focusable. Every action has a live-region announcer line ("Kindrel, fire, 3 reach. Move to row 4, column 5: water square, enemy
Bubblin, start fight"), reusing the announcer in `src/game/a11y/announcer.ts`. Reduced motion: piece moves snap instead of sliding.

## Sim versus view split

Rule of the repo: `src/core` is deterministic plain TypeScript, Phaser is a thin renderer. The board follows it.

| Layer | Holds | Notes |
|---|---|---|
| Board logic (pure TS, new folder under core; no Phaser, no DOM) | Board state, piece list, legal moves, reach by speed, contest result, healing, win test, round cap, turn counter | Integer maths only. Chance comes from one seeded sfc32 stream if ever needed (the first slice has none: fights decide). Own state hash and snapshot, separate from the fight sim hash. |
| Fight sim | Unchanged | A board fight starts a normal match with a stage and two heroes, seeded from the board seed and the turn number. `SIM_VERSION` does not move and no golden changes in the first slices. |
| App layer (`src/game/app`) | Run state, save key, the hand-over to and from a fight, resume after reload | Like the tour run state: in memory plus a small separate localStorage key; never touches the existing save. |
| View (`src/game`) | Board screen, band colours and patterns, cursor, piece sprites, move and fight splash, result card | Procedural drawing from existing hero art, no new art generation. Lazy chunk like the other views. |

Because the board has its own pure state and a fight is only a seeded match, same board seed plus same move list gives the same game
(replayable, and later online-safe).

## Pieces and draft

Eight heroes a side from the 24, drawn at random from the board seed (the sides draw in turn; nobody picks), at most 2 per element
(exactly 6 heroes per element exist). Start on the near row, four each side of the empty centre column. Details and reach table: section 2.30. Verdict there: cap the game at 40 rounds (was 60) and
re-run `tools/sim/board-paper.ts` as the rules acceptance.

## How power points sit on the board

[archon-power-points](../../ideas/done/archon-power-points.md) is a second layer on the same grid (slice H):

- A power point is a flagged square (data, not a piece): six of them, one in each ring position chosen from the seed, mirrored for fairness.
- Holding one at the start of your turn gives a small perk (a first guess: one extra reach, or 10% heal, never a fight modifier) chosen by
  the square's element. Holding all six does not win: the game only shows a banner.
- Archon cycles the points inward; here they stay put, to keep the first version learnable. Revisit after a human paper game.
- Board state therefore carries a per-square flag array from slice B onward (empty until the power-point slice), so no state migration
  is needed later.

Magic, adepts, summons, wraith, light and dark cycle, Apocalypse and Snag on the board remain out of scope (their own ideas; Snag is a
fight reward, not a board piece).

## Slices (each S, one work package, in order)

| Id | Slice | Layer | Files (new unless noted) | Test | Status |
|---|---|---|---|---|---|
| A | Pure board model: grid, bands, draft, reach, legal moves, contest outcome, heal, win and cap | core (no sim state) | board folder under core, export line in `src/core/index.ts`, row in `docs/REPO-MAP.md` | Unit: legal moves, reach, wipe-out, Nexus hold, cap; property test that no move is illegal; same seed same game | built: [archon-board-model-slice-a](../../ideas/done/archon-board-model-slice-a.md) |
| B | Board runner on the paper script's rules, reading the same greedy mover | tools | `tools/sim/board-paper.ts` retargeted to the model | The paper numbers reproduce within noise with the 40-round cap | built: [archon-board-runner-slice-b](../../ideas/done/archon-board-runner-slice-b.md) |
| C | App state: run, save key, resume, fight hand-over (start match, read result) | app | `src/game/app` | DOM test: reload resumes; a fight result updates board health | built: [archon-board-slice-c](../../ideas/done/archon-board-slice-c.md) |
| D | Board screen: grid, bands, cursor, keyboard and pad, announcer lines | view | `src/game` | Unit for cursor and focus; e2e shot of the board on all four bands | built: [board-scene-slice-d-verified](../../ideas/done/board-scene-slice-d-verified.md) |
| E | Fight bridge: split flash, stage per band, Nexus Void fight, result card back to the board | view and app | `src/game` | e2e: one full move-to-fight round trip | built: [archon-board-result-card-slice-e](../../ideas/done/archon-board-result-card-slice-e.md) |
| F | Versus entry (menu toggle, no mode words; no World Tour option, a board run does not use the tour ladder) | app | `src/game/app` | DOM test pins the allowed words; repo test for banned words | built and live: [board-menu-toggle-ui](../../ideas/done/board-menu-toggle-ui.md), [board-menu-go-live-1224](../../ideas/done/board-menu-go-live-1224.md) |
| G | Board AI (the separate idea `archon-board-ai`) | core | board folder | Never-illegal-move property test | built: [archon-board-ai](../../ideas/done/archon-board-ai.md) |
| H | Power points (the idea above) | core and view | board folder, `src/game` | Unit plus shot | built: [archon-power-points-model](../../ideas/done/archon-power-points-model.md), [archon-power-points-turn-wire](../../ideas/done/archon-power-points-turn-wire.md) |
| I | Online turns | netcode | protocol docs first | Own design pass; out of scope here | open |

Slices A to H are sim-free in the sense of the fight sim: none edits fight state, goldens or balance baselines.

## Risks and open questions

- Fun is unproven: the paper simulation measures the rules, not whether people enjoy board turns. A human paper game comes before slice D.
- Game length: 18.7% of greedy games hit the cap at 60 rounds; the 40-round cap needs re-measuring (slice B).
- Air heroes trail slightly because Air is the third ring; the fix is data (band order or heal rate), tried in slice B.
- Fight length multiplies: nine fights a game at about two minutes each is long for one sitting; a save-and-resume (slice C) is required,
  not optional.
- Menu placement: decided here as a toggle inside World Tour and Versus; the owner may overrule.
