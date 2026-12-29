---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
---
# Leaving a fight and coming back: a second look, no new fault

## Goal

Look for a player-visible fault when a player leaves a fight and comes back: hidden tab, lost focus, a key or pad button
released while away, sound, catch-up, pause menu, timers, result screens. Offline and Online.

## Outcome

Closed with no code change: no new fault found by reading the code. No real browser or gamepad was tried.

Earlier work covers the cases: `lost-focus-during-fight-check-1227`, `pause-while-loading-and-bonus-1228`,
`pause-at-any-moment-1228`, `online-held-guard-gap-1227`.

Also read this time, and found sound:

- The World Tour versus splash and the delay before the results run on the wall clock, so they can finish while away. The
  splash leads to a fight that opens paused when the window is unfocused; the results screen waits for input.
- A sleeping computer, or a long-hidden tab with slowed timers, opens the pause menu (`wake-watch`); Online ignores it.
- The Bonus Stage clock stops while hidden or paused.

Known limit, already in docs/NETCODE.md "Hidden-tab policy": an Online player who hides the tab before the arena exists sends
no "switched tabs" notice, so the other player reads the ordinary waiting words.
