---
status: in-progress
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
