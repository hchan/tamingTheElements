---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
---
# Scrolling boxes have names

## Goal

Firefox makes a scrolling box a keyboard Tab stop, and an unnamed one is announced as nothing
(`help-jump-focus-ring-1229`, which covers the Settings form). Name the other scrolling boxes and keep them
keyboard-scrollable.

## Files

- `src/ui/screens/about.ts`, `src/ui/tester/panel.ts`
- `src/game/app/online-lobby-view.ts`, `src/game/app/online-chat-view.ts`, `src/game/app/replay-viewer.ts`

## Outcome

Named the About panel, the open games list, the chat panel and chat log, the replay bar and the tester panel body.
Each has a dom test beside it; none has a `tabindex`. All but the chat log hold focusable controls; they were named
too because the Settings form holds controls and Firefox still stopped on it.

Left alone: the World Tour and Versus pickers already have `tabindex="-1"` (`markMoreBelow`), so they are not Tab
stops; the dialogs and the Help jump row already have names; the Settings form is covered by
`help-jump-focus-ring-1229`.

No browser run: that each named box is in fact a Tab stop in Firefox was not measured.
