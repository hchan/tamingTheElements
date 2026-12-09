---
status: done
sim: no
size: S
added: 2026-12-08
---

# fx stray .tmp file and element-colors test

Remove tracked `src/game/fx/.body.tmp`, guard against tracked `*.tmp` under src (extends no-stray-backup-files), and pin ELEMENT_COLORS / STAGE_ELEMENTS in `src/game/fx/element-colors.test.ts`.
