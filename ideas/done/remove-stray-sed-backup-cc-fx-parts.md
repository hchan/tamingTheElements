---
status: done
added: 2026-11-29
---

# Remove tracked stray file src/game/fx/cc-fx-parts.ts-E

Files: src/game/fx/cc-fx-parts.ts-E
Sim: no
Size: S

A BSD `sed -i` backup (`.ts-E`) is tracked on main (found 2026-11-29 by the ko-collapse test builder). `git rm` it, and add a repo test (tests/repo) that fails if any tracked file ends in `-E` or `.orig`/`.rej`. Check no import or doc references it first.

Progress: 2026-11-29 removed the tracked backup and added tests/repo/no-stray-backup-files.test.ts (fails with the file present, verified).
