---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Settings audio controls survive blocked localStorage

`audioControls()` reads `window.localStorage` outside any try, so a throwing getter (storage blocked) fails the whole Settings screen. Pass `safeLocalStorage()` instead (readVolumes/writeVolume accept undefined).
