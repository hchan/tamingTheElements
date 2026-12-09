---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# Game Master screen: surface store rejections and failed exports

src/ui/screens/game-master.ts drops store failures silently: readStored awaits exportJson with no catch, and
Reload turns a failed export into an empty editor with "Reloaded.". writeSave has no try/catch.

Fix: readStored returns string or undefined on a failed result or rejection; Reload then says "Could not read the save."
and leaves the text alone; writeSave catches and says "Could not write the save."
