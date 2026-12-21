---
status: idea
added: 2026-12-21
priority: high
class: process
---

# Merge queue fast lane for docs-only and --fix rows

The merge queue held 57 rows on 2026-12-21; docs-only and `--fix` rows waited behind slow e2e rows. Add a fast lane that runs docs-only and `--fix` rows first (classify by changed paths and the fix flag), with a test that a docs-only row jumps ahead of an e2e row.
