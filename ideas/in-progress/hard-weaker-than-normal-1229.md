---
status: in-progress
added: 2026-12-29
priority: high
sim: yes
class: bug
---
# Hard is easier than Normal for some heroes

## Problem

Against its own Normal computer on the same hero (sides swapped, 8 seeds), the Hard computer wins only 13 % with lavax, 34 % with echo and
38 % with zephra on SIM 193. A player who picks Hard meets an easier opponent. Numbers:
[hard-spread-cause-1229](../done/hard-spread-cause-1229.md).

## Goal

Confirm at 32 seeds, name the Hard-only difference that loses for each confirmed hero, and fix it with a rule about the situation or a hero
trait, never a list of names. At most two candidate fixes.

## Acceptance

Each confirmed hero reaches at least 50 % against its Normal self; Hard overall stays at 68.1 % or more; the standing still bar stays 24/24;
Normal and Easy play bit-identically.
