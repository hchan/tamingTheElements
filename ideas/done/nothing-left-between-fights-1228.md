---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
---

# A Versus fight leaves nothing behind in the next fight or the menu, and a test holds that

## Goal

Mount, end, rematch and leave a Versus fight many times and show that timers, window/document listeners and DOM nodes do not grow, and
that a late timer or callback from an old fight ends, pauses and announces nothing in the new one. Fix only what a player would notice.

## Files

- src/game/app/arcade-versus-leaks.dom.test.ts

## Progress

- 2026-12-28: filed; read the mount and unmount paths of the route, the Arena, the first-run card, the montage, join-in and the audio.
- 2026-12-28: wrote the test; it passes on unchanged code. No game code changed.

## Outcome

Clean: no fault a player would notice. Guard: `src/game/app/arcade-versus-leaks.dom.test.ts` leaves a fight six ways (while loading,
during the intro, with the first-run card up, mid fight, during the result animation, after Rematch during it) seven times each, rematches
eleven times, and calls an old fight's result and restart into the new one. Window/document listeners, timers, game event subscriptions
and DOM nodes do not grow. It was checked against six broken teardowns of `arcade-versus.ts` (join-in, montage and key listeners not
removed; old result, restart and late chunk not ignored) and fails on each.

One thing runs on after a fight is left: the first-run card's own listeners and timers, for at most 4.1 s. They only mark the card as
seen, so it was left as it is. The test mocks the Arena and Phaser, so the Arena's own teardown (scene events, sound nodes, live
regions) is not measured here; it was only read.
