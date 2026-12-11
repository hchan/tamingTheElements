---
status: done
added: 2026-12-08
sim: no
size: S
---

# Unexport net and platform leftovers

Remove `export` from ONLINE_MAX_FRAME_MS and ONLINE_MAX_STEPS_PER_FRAME (src/game/net/online-tuning.ts) and SPLASH_INDEX_PATH (src/game/platform/splash-art.ts). Each is used only in its own file. Acceptance: `git grep -nE 'export const (ONLINE_MAX_FRAME_MS|ONLINE_MAX_STEPS_PER_FRAME|SPLASH_INDEX_PATH) ' src` is empty; typecheck and lint pass.
