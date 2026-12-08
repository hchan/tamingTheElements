---
status: done
added: 2026-11-29
size: S
---

Status: three dom tests fail on main 4ed9965e4 (seen 2026-11-29 in a docs-only worktree, so not caused by that diff).

# Training page dom tests red on main

`pnpm exec vitest run --project dom` gives 3 failed of 727:

- `src/game/app/training.dom.test.ts` "mounts the panel and a live input display, and unmounts cleanly": expected 4 buttons, got 5 (line 40). A button was added to the training panel without updating the test.
- `src/game/app/training-panel-view.dom.test.ts` "renders reset, infinite meter and dummy rows from the model".
- `src/game/app/training-history.dom.test.ts` "hides and shows the history from the panel toggle".

Likely one cause (a new training panel control). Fix: update the three tests to the new panel, or fix the panel if the button is unintended. Check `git log -S` on the panel view for the commit that added it.

Evidence 2026-11-29: `vitest run --project dom training` passes 4 files, 21/21 on main c6a87bb5b (twin: done/training-dom-reds-on-main.md).

Evidence 2026-11-29: `vitest run --project dom training` passes 4 files, 21/21 on main c6a87bb5b (twin: done/training-dom-reds-on-main.md).
