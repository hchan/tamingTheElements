---
status: done
sim: no
size: S
added: 2026-12-02
---
# storenotice-bottom-pin-shot

## Problem
`#storeNotice` is pinned fixed over the bottom edge while an online match is live or its finished arena is shown (src/ui/styles/main/22-online-live.css). No screenshot shows the pinned banner, so it might cover the action bar, chat or Play again controls.

## Proposed fix
Add a screenshot plus a geometry assertion for both states, and adjust the CSS if the banner overlaps a control (reserve bottom padding or move it), without shifting the arena.

## Test
An e2e assertion that the banner does not overlap any visible interactive control and stays dismissible.
