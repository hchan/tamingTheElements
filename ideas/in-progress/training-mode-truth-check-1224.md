---
status: in-progress
priority: medium
added: 2026-12-24
sim: no
size: S
class: bug
---

# Check that Training mode does what it says, start to finish

## Problem

Training mode has never been checked from start to finish: entering and leaving, every panel control, frame data against real ticks, drills, clips, ghost pick, input display, state left after a reset, keyboard-only use and screen-reader lines.

## Fix

Drive the real modules and the real sim, fix what is broken in the view or model layer, and report anything whose fix lies in `src/core` or another builder's files.
