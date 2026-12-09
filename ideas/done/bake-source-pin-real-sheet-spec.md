---
status: done
sim: no
size: S
priority: medium
added: 2026-12-08
---

# bake source pin: hash the real sheet-spec and pack-sheets

The pin hashed tools/assets/sheet-spec.ts, a one-line re-export, so edits to src/game/assets/sheet-spec.ts (FRAME, ACTIONS, ...) and pack-sheets.ts went unnoticed. Widen the hashed set, re-record (no pixel change, BAKE_VERSION unchanged), and guard that every runtime relative import of bake-rig*.ts is hashed.
