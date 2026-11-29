---
status: idea
added: 2026-11-11
---

# Polish backlog (small items, split out when started)

- [x] Hidden event-log box in the Arcade battle: make it visible or remove it. Shipped 2026-11-28: nothing to remove; the box existed only in the retired legacy `war/` (tag `legacy-crafty-1.0`). `git grep` finds no event-log DOM, id, CSS or reader in the current tree, so no code change and no test (none can fail).
- Hard AI stalemates: some Hard matches never end; find the cause and add a test.
- Wipe transitions between scenes (Phaser 4 filters; see `phaser4-effects.md`).
- Delete duplicate project memory files now that `ideas/` holds the content (owner has not answered).
- Clean stale agent worktrees: agent-aeb6b63a95f3b52f9, agent-a62cdc7d8477edbf4, agent-ade3ba6ffbb851b79, agent-abae408bc9be42aaa.
- repo-score run after each commit batch (Docs and Port progress not yet scored).

Progress (2026-11-28, ideas hygiene): 38493d4f9 only edited a bullet. Backlog items remain open.
