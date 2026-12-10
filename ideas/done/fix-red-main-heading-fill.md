---
status: done
priority: high
added: 2026-12-10
---

# Fix red main: heading fill test and stray backup file

Two reds on main at 3c7a0e9:

- tests/repo/screen-backdrop-heading-fill.test.ts sliced the rule with `.heading[data-splash="settings"]\s*{`, but the selector list now continues with `#battle > .heading[data-splash="loading"]`, so RULE was empty. The slice now allows a selector list (`[^{]*`); see [about-heading-empty-bar](about-heading-empty-bar.md).
- tests/repo/no-stray-backup-files.test.ts failed on the tracked `src/core/board/board.test.ts-E` (a sed -i artifact committed in 6a12a85cc); removed.
