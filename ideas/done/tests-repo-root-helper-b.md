---
status: done
added: 2026-12-08
---

# tests/repo shared repoRoot helper (part b)

Switch the remaining 34 tests in tests/repo that repeat `const root = resolve(import.meta.dirname, '../..');` or `resolve(__dirname, '../..')` to
`import { repoRoot as root } from './helpers/repo-root';` (`as ROOT` where named ROOT). Behaviour identical.
