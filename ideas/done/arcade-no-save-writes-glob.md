---
status: done
priority: low
added: 2026-12-08
---

# Arcade no-save-writes guard: glob instead of a fixed list

tests/repo/arcade-no-save-writes.test.ts checked 5 files and missed arcade-keys-hint.ts, arcade-versus-hints.ts, arcade-versus-kit.ts and
arcade-versus-results.ts. Scan every non-test arcade*.ts under src/game/app, src/ui/screens and src/game/platform via `git ls-files`, with a floor.
