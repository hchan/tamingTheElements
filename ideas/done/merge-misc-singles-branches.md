---
status: done
added: 2026-11-27
---

# Merge: unrelated single branches

Each is its own change; none touch src/core, goldens or the shared files listed in the brief.

- wt-idea-pres1 (4bdb0f87): Help screen Start here / Done note beside Practice (help.ts plus dom test); queued. Duplicate: no.
- wt-idea-ship17 (b3b3da1e): render-only Tour Void floor (void-floor.ts, terrain-view.ts hook, tests); unqueued. Duplicate: no.
- wt-idea-ship13 (2bf3dd29): exports BAR_TOP_PADDING from hud/bars.ts (TS2459 fix) plus idea note; unqueued. Duplicate: no. Check main for the export first (bars collectSide tests merged recently); drop if already fixed.

Next step: merge via merge:queue (pres1, ship17, ship13 after check).

Progress (2026-11-28): not yet merged, still ahead of main: wt-idea-pres1(1).
