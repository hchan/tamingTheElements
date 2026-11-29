---
status: done
added: 2026-11-11
---

# Polish backlog (small items, split out when started)

- [x] Hidden event-log box in the Arcade battle: make it visible or remove it. Shipped 2026-11-28: nothing to remove; the box existed only in the retired legacy `war/` (tag `legacy-crafty-1.0`). `git grep` finds no event-log DOM, id, CSS or reader in the current tree, so no code change and no test (none can fail).
- [x] Hard AI stalemates: some Hard matches never end; find the cause and add a test. Diagnosed 2026-11-29 (diagnosis only): level 5 nykra vs vortigal, 4 of 8 seeds, a contact-edge dither between Hard `stepApart` and the walk-in, see `ai-hard-stalemate-findings.md`; repro `tests/repo/ai-hard-stalemate-edge-dither.test.ts` (`it.fails`). The sim fix is a separate sim:yes item.
- Wipe transitions between scenes (Phaser 4 filters; see `phaser4-effects.md`).
- Delete duplicate project memory files now that `ideas/` holds the content (owner has not answered).
- Clean stale agent worktrees: agent-aeb6b63a95f3b52f9, agent-a62cdc7d8477edbf4, agent-ade3ba6ffbb851b79, agent-abae408bc9be42aaa.
- repo-score run after each commit batch (Docs and Port progress not yet scored).

Progress (2026-11-28, ideas hygiene): 38493d4f9 only edited a bullet. Backlog items remain open.

## Progress (2026-11-29)

- Event-log box: `git grep` finds no event-log/feed element in src, ui or index.html; already removed. Item done.
- Hard AI stalemates: fixed earlier (ARCADE_AI_STALE_TICKS escape in `arcade-steer.ts`, `arcade-kit.ts`), pinned by `tests/repo/arcade-stale-seeds.test.ts` and the balance baselines (stalemates counted). Item done.
- Scene wipe slice (2026-11-29, polish-wipe-shared): Arena now uses the shared `wipeReduced` like Cinematic (was a duplicated inline expression); pinned by `tests/repo/scene-wipe-shared-reduced.test.ts`. No visual change, so no screenshot. Menu->picker wipe is CSS (`menu-motion.css`); a Phaser filter wipe is still open.
- Remaining: scene wipe transitions (not small; needs a Phaser filter slice), memory-file dedupe (owner decision), stale worktree cleanup (not a repo change), repo-score runs (process).
