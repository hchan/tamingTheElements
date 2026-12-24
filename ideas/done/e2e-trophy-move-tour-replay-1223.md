---
status: done
priority: high
added: 2026-12-23
---

# Move tour, tour ladder and playtest-replay e2e assertions to unit tests

Progress: 2026-12-23 builder wrote 2 new test files and mapped every assertion (see Outcome); the e2e specs are left for the other builder to delete or shrink.

## Problem

tests/e2e/tour.spec.ts (35 s), tour-challenges-ladder.spec.ts (31 s) and playtest-replay.spec.ts (29 s) check logic that is not a journey (Testing Trophy: e2e only for journeys and wiring).

## Proposed fix

Point each assertion at an existing unit test or add one; no src change.

## Test

See the Outcome table.

## Outcome

New tests: src/game/app/tour.fight-wiring.dom.test.ts (the Tour and Ladder end-of-fight wiring with the arena faked: win saves and shows stage 2, resume offers it, loss offers Continue, stale result ignored, ladder win/loss/floor text and stored rung) and src/game/replay/playtest-download.test.ts (scripted playtest, download text, store, cursor plays to ok). Each was shown to fail with the logic broken (advance(r, !win), climbMove(rung, !won), recorder dropping the player's commands) and restored.

Verdict per TEST:
- tour.spec test 1 (pick, Stage 1 card, fight, Stage 2 card, reload and Resume): keep: the one World Tour journey (menu -> World Tour -> Start tour -> Fight -> arena ready), the builder after this one shrinks it to that; the knock-out stepping, map and persistence assertions are deletable.
- tour.spec test 2 (splash skip, leave mid-splash): deletable.
- tour.spec test 3 (controls once, splash bench, stage chip): deletable.
- tour.spec test 4 (reduced motion skips splash): deletable.
- tour.spec test 5 (Game over card, Play again): deletable.
- tour-challenges-ladder.spec: deletable (the 1280x720 fit of #dailyResultRow is CSS layout with no unit equivalent; fold it into a screenshot spec if it matters).
- playtest-replay.spec: keep: wiring (real key events through the arena into the recorder, a real Blob download, IndexedDB write, the viewer scene and its teardown); it can lose the hash and tick asserts, now unit-tested.

| spec:line | assertion | new home | notes |
| --- | --- | --- | --- |
| tour:27-35 | Stage 1 card: Location, Opponent, Difficulty Easy, Continues 3 of 3 | tour-cards.dom.test.ts:21; heading and Fight: tour.dom.test.ts:98 | |
| tour:36-43 | map aria-label "0 of 9 stages cleared", 9 pins, current/locked pins with Locked/Cleared labels | ui/screens/tour-map.dom.test.ts:11-36 (pins, aria-label, "(Locked)", "Stage 1: Fire, Cleared") | the CSS "Locked" badge via ::after (tour:44-45) needs a stylesheet: page-level, no unit equivalent |
| tour:46 | save holds "stage":0 after Start | tour.dom.test.ts:98 (stage 0, continues 3, status playing); key: tour-store.test.ts:39 | |
| tour:48-52 | versus splash names Stage 1, You: Fiara, Opponent | tour-cards.dom.test.ts:47; tour.dom.test.ts:256 | 1.2 s auto-advance: tour.dom.test.ts:256 |
| tour:53,56-60 | splash gone, arena up, then a won best-of-3 lands on the Stage 2 card | tour.fight-wiring.dom.test.ts "Fight, click the splash, then a win saves stage 2" | KO stepping itself is sim work, not Tour wiring |
| tour:61-65 | arena torn down, 1 cleared pin, save holds "stage":1 | tour.fight-wiring.dom.test.ts (loadRun stage 1); pin label: tour-map.dom.test.ts:35 | canvas removal: game-handle teardown, page-level |
| tour:67-71 | reload offers "stage 2 of 9", Resume lands on the Stage 2 card | tour.fight-wiring.dom.test.ts same test (remount over same storage); tour.dom.test.ts:121,134 | |
| tour:75-88 | splash shows two svgs, leaving mid-splash starts no battle, a click skips | tour.dom.test.ts:295 (click skips), :360 (leaving), :305 (holdSplash) | |
| tour:92-97 | Controls fact once, kbd chips | tour.dom.test.ts:221,230 | |
| tour:98-106 | 4 bench entries, portraits scale smoothly (image-rendering auto) | ui/screens/tour.dom.test.ts:119-141 (4 bench names, 6 faces, imageRendering 'auto') | |
| tour:107-110 | Enter skips splash; chip "Stage 1 of 9 3 continues left" | tour.dom.test.ts:317 (held Enter ignored), :295; chip: ui/screens/tour.dom.test.ts:145; in the fight: tour.fight-wiring.dom.test.ts | |
| tour:111 | no first-run card in the fight | no Tour code draws #firstRunHint; first-run flag: tour.dom.test.ts:230 | page-level absence check, deletable |
| tour:112-118 | keys shown once, then gone on Resume | tour.dom.test.ts:230 | |
| tour:122-131 | reduced motion skips the splash | tour.dom.test.ts:326,334 | |
| tour:135-151 | Continue disabled, Give up, Game over card with stages cleared, continues used, hero team, Main Menu link, Play again returns to the picker | tour.dom.test.ts:187,194,205; tour-cards.dom.test.ts:65,74; lines: tour-summary.test.ts:11-16, tour-won-summary.dom.test.ts:49 | |
| ladder:37-43 | Challenges card, Daily/Survival/Ladder enabled, "Rung 1 of 20" | tour.fight-wiring.dom.test.ts "opens with Daily, Survival and Ladder enabled"; tour-challenges.dom.test.ts:132 | screenshots are SHOT_DIR only |
| ladder:45-51 | win: result line "Ladder yyyy-Sn: rung 2 of 20", "Up a rung!", "Rung 2 of 20" | tour.fight-wiring.dom.test.ts "a win climbs rung 1 to 2" (also checks the stored rung); model: climb-model.test.ts:15 | |
| ladder:53-58 | loss: "rung 1 of 20", "Down a rung." | tour.fight-wiring.dom.test.ts "a loss from rung 2 drops to rung 1"; floor: climb-model.test.ts:20; "Held your tier." covered too | |
| ladder:60-65 | #dailyResultRow fits 1280x720 | none | CSS layout, page-level |
| ladder:66-68 | Back returns to the picker; no page errors | tour.fight-wiring.dom.test.ts "Back from the result returns to the picker"; tour-challenges.dom.test.ts:161 | page errors: page-level smoke |
| replay:50-53 | download has seed 7 and tickCount over 50 | playtest-download.test.ts "the download text parses back" | file text is serializeReplay, as download.ts writes |
| replay:55-65 | one replay kept in IndexedDB | playtest-download.test.ts "the store keeps the recording"; replay-store.test.ts:15 | the real browser write: keep in the shrunk spec |
| replay:67-74 | viewer plays back, status OK, tick equals tickCount | playtest-download.test.ts (ReplayCursor ok, tick); replay-session.test.ts:78; viewer DOM: replay-viewer.dom.test.ts:67 | divergence case: playtest-download.test.ts, replay-session.test.ts:87 |
| replay:76-80 | back to main: canvas gone, listeners 0, no errors | replay-viewer.dom.test.ts:200 (unmount destroys the game) | `__TTE__.listeners()` is a page-level hook |
