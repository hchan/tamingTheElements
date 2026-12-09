---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# padBind: reject out-of-range buttons

## Problem

`padBind` accepts any button index, while `parsePadOverrides` drops anything above `PAD_MAX_BUTTON` (31). A row bound to button 40 works for the session, is saved as `{charge: 40}` and silently vanishes on reload.

## Fix

`padBind` returns `o` unchanged (no `swappedWith`) for a non-integer, negative or too-large button. `PAD_MAX_BUTTON` is exported for the test.
