---
status: done
added: 2026-11-27
---
# Tag press with no visible reason (from qa-r65)

In a 1280x720 2v2 run, a Tag press on a healthy hero (key 3, 269/297 hp) gave no swap and no line. The refusal path exists: `swapRefusalLine` and the busy-grace line `SWAP_BUSY_LINE` ("Can't tag right now", `src/game/hud/swap-notice.ts`, `src/game/scenes/swap-feedback.ts`), both tested. The reported case has no sim `SwapBlock` bit, so the line stays silent.

Open: reproduce it with a scripted press (sim state logged) before choosing between a sim-side reason (needs owner design approval, touches `src/core`) and a view-only hint such as a dimmed key. No code change until reproduced.

## Finding (2026-11-28, estimate from code reading; not reproduced in a browser)

The sim has no hidden refusal: a healthy hero with no `SwapBlock` bit is refused only by `busy`, and the view covers that with the busy-grace line. The gap was in `SwapFeedback.noteSwap`: a press landing on a hit-stop tick returned early without arming `pendingSwap`, and the keyboard agent resends the swap (`SWAP_RETRY_TICKS`) without calling `onSwap` again (`fresh` is 0), so a press that hit-stop delayed and `busy` then refused (the hit that caused the stop usually also block-stuns or dashes the hero) never produced the line. Fix: arm `pendingSwap` during the hit-stop too (`src/game/scenes/swap-feedback.ts`, test `swap-feedback.test.ts`). The game tick stands still in hit-stop, so the grace only runs after play resumes. Still open: confirm with a scripted 2v2 press that this was the reported case.

Done 2026-11-29: browser-confirmed by tests/e2e/tag-busy-line.spec.ts (Charge+Tag in one tick shows "Can't tag right now"; fails with checkBusySwap disabled). The exact healthy-hero case in qa-r65 stays unreproduced.
