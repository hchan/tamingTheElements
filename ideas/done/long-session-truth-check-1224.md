---
status: done
added: 2026-12-24
priority: medium
class: bug
size: M
sim: no
---

# Two hours without a reload: what builds up from the first match to the fiftieth

## Problem

A player who never reloads repeats the same cycles many times: Versus fight, Rematch, results, menu; World Tour; Training;
tutorial; Board; Replay Viewer; an online match left and joined again. Anything added per match and never removed
(listeners, timers, DOM, caches, stored entries) or carried over into the next match would show up only late in a session.

## Proposed fix

Trace each cycle in code and in tests that run it repeatedly and compare counts. Fix what is proven (at most five).

## Test

A test per fix that mounts and unmounts N times and compares counts.

## Outcome

Four defects, each with a test that failed before its fix.

1. Every screen that opened a save store added a BroadcastChannel and an IndexedDB connection that nothing closed; a save in
   another tab was then announced once per store. One store per tab: `src/game/platform/storage/create-save-store.idb.test.ts`.
2. Every battle and Training visit added a replay database connection. One per tab:
   `src/game/platform/storage/replay-store.test.ts`.
3. The hero picker added a `hashchange` listener per visit and lead change, each keeping an old picker in memory. One pending
   listener: `src/ui/screens/hero-select-backdrop.dom.test.ts`.
4. Online: a rest notice during a match that the opponent then left stayed set, so a later match ended on the resting screen
   instead of its result: `src/game/app/online-quick-screen.dom.test.ts`.

Read and found nothing to fix: battle teardown (Arena, action bars, timers, audio), World Tour, tutorial, Board, Replay Viewer,
the online screen's leave and rejoin, stored replays and save backups (both capped at 5). Left over:
[long-session-leftovers-1224](../brainstorm/long-session-leftovers-1224.md).

Seen in a real browser: a temporary Playwright spec (never committed) repeated the menu, fight and results cycle with 13 samples.
Page nodes stayed at about 2158, listeners grew by one per cycle (226 to 238), the heap stayed between 14 and 18 MB, and no lost
graphics context was reported. It is a few minutes of cycles, not two real hours.
