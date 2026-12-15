---
status: done
added: 2026-12-15
priority: medium
---

# Docs relative links guard

Covered: tests/repo/links.test.ts already fails on broken relative markdown links in README.md, CLAUDE.md, docs/**, .claude and tools markdown (ignores URL schemes and anchors, strips fragments, skips code fences). No new test needed.
