---
status: done
added: 2026-12-17
priority: medium
---

# mq-add.sh auto-repacks sheets.generated.json on a hash conflict

Art merges conflict on `src/game/assets/sheets.generated.json` almost every time. The manual recipe is: `git merge main`, `git checkout --theirs` the file, symlink node_modules, `assets:sheets`, `vitest run tests/repo/sprite-sheets.test.ts`, remove the symlink, commit. Make `mq-add.sh` (or merge:queue) run it when that file is the only conflict.

**Acceptance:** a test merges two branches that both change the file and the result passes the sprite-sheets test with no human step.

Done 2026-12-17: tools/ci/merge-queue-sheets-conflict.ts (pure plan plus runner), wired in merge:queue; test tests/repo/merge-queue-sheets-conflict.test.ts.
