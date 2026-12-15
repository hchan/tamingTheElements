---
status: done
added: 2026-12-15
sim: no
size: S
priority: high
---

# Gate red 1215d: inline rAF guard

PC gate red on 99ad3a4: tests/repo/e2e-inline-raf-guard.test.ts failed because tests/e2e/ui-css-screens-shots.spec.ts inlined a double-rAF wait. Migrated to `frames` from support/wait.ts (versus-pick-best-captions has no inline rAF; the earlier diagnosis was wrong).
