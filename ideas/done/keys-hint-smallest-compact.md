---
status: done
added: 2026-12-02
---
# Versus keys hint: compact at Smallest

## Problem
At Display Size Smallest (1280x720), after the FIGHT! banner the local Versus keys hint wrapped to six lines and sat beside the first-run card (seen in the PC screenshot of the keys-hint builder). It is cramped.

## Proposed fix
Show one line per player with the core keys only (move, attack, attack 2, dash, guard, super, tag, tag 2) and shorter labels; the full list stays on the pause screen and Help. Font stays 14px (min text size), position stays clear of the action bars and HUD bars.

## Test
dom vitest in src/game/app/arcade-versus.dom.test.ts: the hint is two lines, each short, with no rarely used actions. The arcade-local.spec.ts HUD-bar assertion keeps passing (PC e2e).
