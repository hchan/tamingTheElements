---
status: done
added: 2026-12-16
priority: low
sim: no
---
# Share local flag helper, inline default stores

Added `readLocalFlag`/`writeLocalFlag` (src/game/platform/storage/local-flag.ts); record-setting and tutorial-setting are thin wrappers. Removed the private `defaultStore()` wrappers in touch-layout.ts and first-run-hint.ts (pad-bindings.ts left alone).
