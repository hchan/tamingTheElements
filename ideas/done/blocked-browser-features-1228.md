---
title: A browser that blocks storage or gamepads still saves for the session, keeps its settings and opens the pick screens
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

With site data blocked, `indexedDB` exists but refuses to open, so every save load fails and Settings hides its form.
Volume, game speed, damage numbers, record playtests and mute are silently ignored without `localStorage`. A World Tour or
Board run is lost on leaving the screen although the note says to keep the tab open. A refused `getGamepads` throws on the
pick screens.

## Files

- src/game/app/board-run.ts
- src/game/app/join-in-pad.ts
- src/game/app/tour-save-note.ts
- src/game/app/tour-store.ts
- src/game/audio/arena-audio.ts
- src/game/audio/sfx.ts
- src/game/platform/damage-numbers-setting.ts
- src/game/platform/game-speed-setting.ts
- src/game/platform/storage/create-save-store.ts
- src/game/platform/storage/idb-save-store.ts
- src/game/platform/storage/local-flag.ts
- src/game/platform/storage/local-save-store.ts
- src/game/platform/storage/save-store.ts
- src/game/platform/volume-setting.ts
- src/ui/screens/pick-input.ts
- src/game/app/blocked-browser.dom.test.ts
- src/game/audio/blocked-mute.dom.test.ts
- src/game/platform/blocked-settings.dom.test.ts
- src/game/platform/storage/blocked-storage.dom.test.ts
- src/game/platform/storage/refused-then-opened.dom.test.ts
- src/ui/screens/blocked-gamepad.dom.test.ts
- ideas/done/blocked-browser-features-1228.md

## Outcome

- A refused IndexedDB now falls back to localStorage, or to page memory with the "Not saved" notice
  (`src/game/platform/storage/blocked-storage.dom.test.ts`).
- What was saved or cleared while it was refused is marked (`Taming the Elements.ahead`) and taken into the database
  when it opens again, so the older record there does not replace it
  (`src/game/platform/storage/refused-then-opened.dom.test.ts`).
- Device settings and mute hold for the page without localStorage (`src/game/platform/blocked-settings.dom.test.ts`,
  `src/game/audio/blocked-mute.dom.test.ts`).
- World Tour and Board runs that storage refuses survive leaving the screen; a refused gamepad does not stop the join-in
  (`src/game/app/blocked-browser.dom.test.ts`) or the hero pick (`src/ui/screens/blocked-gamepad.dom.test.ts`).
- Not handled: an `indexedDB.open` that never answers still leaves Settings on "Loading...". Seen in no real browser here.
