---
status: done
added: 2026-11-27
source: qa-r123-findings.md (open items)
---

# QA r123 leftovers

Split from qa-r123-findings (closed 2026-11-27, idea-b28) after checking main at 313113977. Item 3 (Key Bindings opens scrolled down) is fixed in code: `src/ui/router.ts` scrolls to the top on every route change. r124 saw it on an older build, so confirm with one real-game screenshot. Update (2026-11-29, qa-r123-leftovers): the key-bindings-scroll-top spec is covered by another builder, so no spec is written here. Items 1, 2 and 7 are done; items 4, 5, 6 and 8 stay open (the key-label item 3 below also stays open).

## 1. Help "Jump to" chips ragged

DONE (2026-11-29).

Chips wrap 2 / 3 / 5 per row with the label inline (`src/ui/screens/help.ts:101`). Layout is in shared `main.css`, so it needs a non-shared style or an owner-approved CSS change. Severity low.

## 2. Picker "More below" chip overlaps the list

DONE (2026-11-29, qa-r127 pill in `src/ui/styles/main/10-picker-layout.css:85`).

The `data-more` cue is set in `src/ui/dom.ts:28`; the chip sits on the sticky bar edge and cuts the intro line (r124 `02-versus.png`, `04-picker-2v2.png`). Placement is CSS. Severity low.

## 3. Key labels disagree between the table, the bar and Help

DONE (2026-11-30, qa-r123-leftovers-3-5): already consistent, no build. The bar and first-run card read `actionKeyLabel` (`bindings.ts`); Help's bar list shows both keys (`H / 5 Charge`, `help-guide.ts` `actionBarKeys`); the Key Bindings table header says `Super (bar: 9)` and keeps Charge as H because Tag 3 owns Digit5 in a four-hero party (SHARED_CODE stays). Pinned by `key-bindings.dom.test.ts` and `help-guide.test.ts`.

Defaults in `src/game/platform/input/bindings.ts` are Super X/9, Dash E/7, Charge H/5. Help (`src/ui/screens/help-guide.ts:36-40`) and the bar show the number keys only. Digit5 is shared with Swap 3 on purpose (SHARED_CODE), so pick one primary label per action for the bar and Help. Touches the shared action bar. Severity low.

## 4. Tour card shows no per-hero life

Stage 2+ can start with the lead nearly dead (r123), though r124 did not reproduce it. The "Your team" row in `src/ui/screens/tour.ts` should show life per hero. Severity medium.

Progress (2026-11-29, qa-r123-tour-life): NOT DONE, blocked as a sim/save item. `TourRun` (`src/game/app/tour-model.ts`) holds only seed, hero, roster, stage, continues, status; there is no per-hero life in tour state or save, and every stage starts a fresh match, so the UI has no life to show. Also `tour.ts` has no visible "Your team" row (only an srOnly picker legend and the resume card text `team A, B, C`). Needs a schema decision (carry life between stages, or show the live in-match life) first.

## 5. Super cut-in band covers status chips

DONE (2026-11-30, qa-r123-leftovers-3-5): already fixed, no build. `chipHiddenByCut` (`src/game/hud/combo-cut.ts`, used in `hud-status-chips.ts:105`) hides chips under the band and `comboCutFade` fades the combo text; tested in `combo-cut.test.ts`.

The Titan Slam band (r123 `62-super-1.png`, r124 `52-super-a.png`) sits over the ADREN and SAFE chips and the combo text. Decide whether HUD chips dim or hide during the cut-in. The fix would touch shared fx and HUD files. Severity low.

## 6. No wind-up cue before the Tour rush

DONE (2026-11-30, tour-rush-windup-cue): the cue already exists in `src/game/app/tour-windup.ts`.

The foe holds at 232 px, then rushes with no flash or growl. A short telegraph would mark the fight start. r124 found the opening lively, so priority is low.

## 7. Heavy hits have no hit-stop

DONE (2026-11-29, hit-stop already exists, see the check below).

Feel note from r123: no hit-stop or shake is visible on super or heavy hits. `src/game` has no hit-stop code. A presentation-only freeze is possible in the game layer. A sim-side freeze would change src/core and goldens, so it needs a design call first. Severity low.

**Checked 2026-11-29 (qa-r123-hit-stop): already exists, no build.** The premise "`src/game` has no hit-stop code" is wrong. `src/game/fx/event-fx.ts` `hitStop()` reads the sim `hitStop` events (Arcade sim freeze) and drives victim jitter, shake by strength, KO punch/wash and the super cut; `src/game/fx/motion.ts` `holdFramesFor`/`classicWeightFor` hold the flash frames on heavy hits (view-only, reduced-motion aware); `ability-motion-view.ts` delays ramps by `hitStop`. What r123 saw is likely Classic (no sim hit-stop) or a headless run with reduced motion. Remaining option, if the feel is still wanted in Classic: a design call on a Classic view-only freeze (not filed).

## 8. Obstacle blasts stun with no cue

In r123 a naive attack-only bot dealt no damage: its first shots hit a rock obstacle and stunned the player. Blasts that hit terrain need a clearer cue. Severity low.

DONE (2026-11-30, obstacle-blast-stun-cue): closed, no build. `projectileBlocked` already drives rock sparks and the "Rock blocks the shot." line (`src/game/fx/terrain-fx.ts`), tested in `terrain-fx.test.ts`; the sim has no rock-to-player stun. See `ideas/done/obstacle-blast-stun-cue.md`.

Progress (2026-11-29, qa-r123-keybindings-scrolltop): Key Bindings scroll-top CONFIRMED, no build. `tests/e2e/key-bindings-top.spec.ts` (P1, already in test-tiers) scrolls Settings down, routes to #keyBindings and asserts scrollY 0 plus heading and first row in viewport; passed on PC (job 20261130-055446-short-c363ba, 1 passed). Real-game screenshot shows the page at the top: `.scratch/qa-r123-keybindings-scrolltop/key-bindings.png` (run with SHOT_DIR).

## Item 4 closed (2026-11-30, qa-r123-leftovers)

Checked on main 144a43f72: no build, nothing to show. `TourRun` (`src/game/app/tour-model.ts:80`) has no per-hero life and every stage starts a fresh match at full life, so a Tour card row would always read full and a low-life start cannot come from carried state (r124 could not reproduce it). `tour.ts` has no visible "Your team" row either (only an srOnly legend). Reopen only if a design call adds life carried between stages.

## Remaining

None: all items are DONE or closed (2026-11-30).
