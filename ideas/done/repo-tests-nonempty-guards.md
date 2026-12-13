---
status: done
added: 2026-12-13
priority: low
---

# Non-empty guards for repo tests

Three tests in tests/repo could pass vacuously on an empty list. Added guards: `REDRAWN.size > 0` (build-assets-redrawn), a relative-link match
count above 0 (dark-flags-ledger), and `trackedMarkdown().length > 10` (docs-ideas-links, as docs-idea-paths does). Each guard fails on an empty
list by construction (`toBeGreaterThan` on 0).
