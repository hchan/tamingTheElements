---
status: done
added: 2026-12-08
---

# tests/repo shared repoRoot helper (part a)

47 tests in tests/repo repeat `const root = resolve(import.meta.dirname, '../..');`. Add tests/repo/helpers/repo-root.ts exporting `repoRoot` and
switch up to 25 of them to `import { repoRoot as root } from './helpers/repo-root';`. Remaining files are a follow-up slice.
