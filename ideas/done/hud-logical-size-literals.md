---
status: done
sim: no
size: S
added: 2026-12-08
---

# HUD logical size literals

action-bar-layout.ts, arcade-hud.ts (hudFrame) and bars.ts hard-code 720/640/1280; use LOGICAL_WIDTH/LOGICAL_HEIGHT from boot/viewport. Values unchanged.
