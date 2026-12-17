---
status: done
added: 2026-12-17
priority: low
---

# Design docs claims check

New tests/repo/design-docs-claims.test.ts: every src/tools/ideas/docs/tests path, ?ff= flag and ADR number cited in docs/design/*.md (except delayed-hyper.md) must exist; a path marked planned must not exist yet. No drift found at time of writing.
