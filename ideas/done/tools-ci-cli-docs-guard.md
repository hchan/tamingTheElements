---
status: done
added: 2026-12-08
sim: no
size: S
---

# tools/ci CLIs must be referenced

Six tools/ci CLIs were referenced by nothing but their own tests: dropped-test-cases, guards-for-files, merge-precheck, open-branch-duplicate-slugs, evidence-shadow-report, e2e-red-queue. Add tests/repo/tools-ci-cli-referenced.test.ts (every CLI-entry tools/ci/*.ts basename appears in package.json, docs, .claude or another non-test tools file) and list the six in docs/TESTING.md.
