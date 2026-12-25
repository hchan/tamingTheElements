---
status: done
added: 2026-12-24
priority: medium
class: bug
size: M
sim: no
---

# First visit truth check

Follow a brand-new player with empty storage from opening the page to winning a first fight and seeing the results. Check that
every screen tells the truth and leads somewhere sensible. Fix at most the five worst real defects, each with a failing test;
file the rest in one leftovers idea.

## The walk (read from code, then walked in a browser)

| Step | Player sees | Expected to do | Clear and true? | Controls lead |
| --- | --- | --- | --- | --- |
| Start-up | A static loading line, then the main menu. No intro or skip screen | Pick an entry | Yes. Focus starts on World Tour | - |
| Menu, World Tour | "Three heroes, nine fights in a row" | Pick a team | Yes | Tour picker |
| Menu, Versus | "One match: the computer, or a friend at this keyboard" | Fight | Yes | Versus picker |
| Menu, Online | "One match against a friend over the internet" (featured) | Host or join | Yes (checked by its own idea this week) | Online |
| Menu, Settings | "Sound, controls and display" | - | Yes | Settings |
| Menu, Help | "How to play" | Read, or Practice | Yes, but nothing on the menu names the lessons | Help |
| Finding lessons | Help, "Practice" link with a "Start here" chip, also in "Ways to play" | Open it | Yes once on Help | `#tutorial` |
| In a lesson | Card "N of 11", ring on the slot, one button "Skip" | Do what the card says | Button was wrong: it leaves all of practice, not one step (fixed) | Help |
| Lesson pause menu | Resume, Restart, Give up, Quit to menu | - | "Give up" was wrong: it only restarted the fight, and did nothing once done (fixed) | - |
| Lesson left halfway | Skip or Escape, then back later | - | Starts at lesson 1 again; nothing says so | Help |
| Hero pickers | Prefilled: Versus Sindarosa vs Rokcore, Normal, 1v1; Tour Sindarosa, Pax, Curomo | Fight / Start tour | Yes. Nothing shows as locked (unreleased heroes are hidden); an emptied slot disables the button with "Pick N more heroes" | Fight / stage 1 card |
| First fight, Versus | "First blood" card with the live key bindings | Fight | Yes. Goes on timer, key, click or Got it, and stays away afterwards | - |
| First fight, Tour | Stage 1 card with a Controls row, Easy | Fight | Yes. The row replaces the in-fight card | Splash, fight |
| First Versus win/loss | "Victory!" / "Defeat", "Winner" / "You lost", summary | Rematch (focused) | Yes. Nothing is saved but a replay | Rematch, Change fighters, Download replay, Main Menu |
| First Tour win | The "Stage 2 of 9" card | Fight | The card has no "you won" words; the arena says "K.O." first | Stage 2 fight |
| First Tour loss | "Defeat at Stage N of 9", continues left | Continue | Yes | Continue, Give up, Main Menu |
| Second visit | Tour offers Resume; Help chip reads "Done" after lessons; no first-run card; no false "keys moved" note | Resume | Yes. The Versus pick is forgotten on reload (other branch) | - |

## The two leads

- (a) Escape in a lesson also opens the pause dialog: **confirmed** from code and by a failing test. The lesson's listener runs
  before the pause dialog's and did not mark the key handled, so the dialog opened on `document.body` over the screen being left
  until Phaser destroyed the fight on its next frame. Fixed.
- (b) Replay Viewer control bar covers the action bar: **rejected** as worded, because a replay draws no action bar (input is
  mounted only for live play). The bar does float over the bottom of the arena; `02-menu-controls.css` says that is intended.
  How much of the fighters it hides is to be seen from a picture.

## Fixed

1. Escape leaving a lesson no longer pauses the fight being closed. `src/game/app/tutorial-escape-pause.dom.test.ts`
2. No "Give up" in the pause menu of a lesson or hero drill. `src/game/app/tutorial-setup.test.ts`
3. The card button reads "Skip practice" / "Skip drill". `src/game/app/tutorial-return.dom.test.ts`

Each test was seen failing before the change. Leftovers: `ideas/brainstorm/first-visit-leftovers-1224.md`.

## Outcome

Three defects fixed. A temporary Playwright spec (never committed) walked the table in a real browser with empty storage: menu,
Help, pickers, lesson, pause menu, drill, first Versus win and loss, World Tour win and loss, second visit and the replay bar. All
six tests passed. In World Tour the arena says "K.O." and "Perfect" before the stage 2 card. The replay bar covers the bottom
third of the arena (`02-menu-controls.css` states that as intended). Tests: `src/game/app/tutorial-escape-pause.dom.test.ts`,
`src/game/app/tutorial-setup.test.ts`, `src/game/app/tutorial-return.dom.test.ts`.

Not verified: that empty storage shows no false "keys moved" note (read from code only).
