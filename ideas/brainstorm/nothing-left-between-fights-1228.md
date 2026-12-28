---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# Check that nothing from one Versus fight leaks into the next one or the menu

## Goal

Mount, end, rematch and leave a Versus fight many times and show that timers, window/document listeners and DOM nodes do not grow, and
that a late timer or callback from an old fight ends, pauses and announces nothing in the new one. Fix only what a player would notice.

## Files

## Progress

- 2026-12-28: filed; reading the mount and unmount paths.

## Outcome
