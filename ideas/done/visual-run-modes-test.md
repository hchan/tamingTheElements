---
status: done
added: 2026-12-12
priority: low
---

# Test the visual runner mode map

`tools/visual/run.ts` is untested. Move the mode map into a pure `visualPlaywrightArgs(mode)` plus `cleansOutput(mode)` in `tools/visual/run-modes.ts`; `run.ts` keeps the spawn. Unit test `tests/repo/visual-run-modes.test.ts`: exact args for capture, pacing, abilities, stills, regress, update (capture has both projects, update has `--update-snapshots`), unknown mode is undefined, only capture cleans output; optionally every `visual:*` script in package.json names a known mode.
