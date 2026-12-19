---
status: done
priority: medium
added: 2026-12-17
---

# Testing docs claims pinned (testing-docs-claims-1217)

Checked TESTING.md, BRANCHING.md, DEPLOYMENT.md and SECURITY-GATES.md against package.json scripts, file paths, workflow
names and triggers, vitest project names, coverage floors and e2e router exit codes. Only SECURITY-GATES.md was stale: CodeQL,
secret scan and dependency audit run weekly plus manual dispatch, not on push, PR or nightly. Fixed, and pinned by
`tests/repo/testing-docs-claims.test.ts`.
