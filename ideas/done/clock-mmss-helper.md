---
status: done
added: 2026-12-08
sim: no
size: S
---

# clock-mmss-helper

`waitText` (online-quick-model.ts) and `formatReplayClock` (replay-viewer.ts) format m:ss identically. Add `mmss(secs)` to src/game/platform/text.ts (floor and clamp at 0) and use it in both callers.
