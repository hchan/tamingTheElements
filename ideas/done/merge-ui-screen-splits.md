---
status: done
added: 2026-11-27
---

# Merge backlog: ui screen splits (long-ui9/13/14/15/16/17)

Finished, unmerged one-commit helper extractions in src/ui/screens.

None touch src/core, goldens or shared files (main.css, Hud.ts, action-bar.ts, arcade-hud.ts, pose-layer.ts, REPO-MAP.md) unless noted. None are duplicates unless noted.

## Branches (branch, sha, chain, what)
- wt-long-ui13 e026fd23, queued: padBindingsSection into row/status helpers.
- wt-long-ui14 1de2e361, queued: settings renderForm into advanced/controls/display sections and wireSubmit.
- wt-long-ui15 8a5c6c36, queued: createPortalFx draw and static-glow helpers.
- wt-long-ui16 33259e95, queued: arcadePickView hint and action builders (arcade-versus.ts, not arcade-hud.ts).
- wt-long-ui17 af29c852, queued: gameMasterScreen into helpers.
- wt-long-ui9 ed448dda, UNQUEUED: key-bindings screen helpers.

## Flags
- src/core/goldens/shared files: no. Duplicate: no. ui9 and ui13 are both key/pad binding screens (separate files, no overlap seen).

## Next step
- ui13/14/15/16/17: merge via merge:queue (already queued).
- ui9: enqueue, then merge via merge:queue.

Progress (2026-11-28): not yet merged, still ahead of main: wt-long-ui13(1) wt-long-ui14(1) wt-long-ui15(1) wt-long-ui16(1) wt-long-ui17(1) wt-long-ui9(1).

Closed 2026-11-30: obsolete, work already on main (tools/ci/size-grandfather.json longFunctionFiles is empty, MAX_LONG_FUNCTION_FILES = 0, eslint max-lines-per-function 120 enforced on src/game and src/ui; renderSmooth measured 90 lines; old wt-long-* branches thousands of commits behind main)
