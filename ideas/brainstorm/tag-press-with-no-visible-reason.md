---
status: idea
added: 2026-11-27
---
# Tag press with no visible reason (from qa-r65)

In a 1280x720 2v2 run, a Tag press on a healthy hero (key 3, 269/297 hp) gave no swap and no line. The refusal path exists: `swapRefusalLine` and the busy-grace line `SWAP_BUSY_LINE` ("Can't tag right now", `src/game/hud/swap-notice.ts`, `src/game/scenes/swap-feedback.ts`), both tested. The reported case has no sim `SwapBlock` bit, so the line stays silent.

Open: reproduce it with a scripted press (sim state logged) before choosing between a sim-side reason (needs owner design approval, touches `src/core`) and a view-only hint such as a dimmed key. No code change until reproduced.
