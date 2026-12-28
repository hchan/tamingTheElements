---
title: A browser that blocks storage or gamepads still saves for the session, keeps its settings and opens the pick screens
status: idea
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
