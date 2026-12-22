---
status: done
added: 2026-12-22
priority: high
class: process
size: S
sim: no
---

# mq-add idea-link guards

Goal: three merges were reverted after the post-merge check for broken idea links. mq-add `checks` runs the idea-link repo tests (known-red-ideas-exist, e2e-idea-paths, docs-idea-paths, ideas-links, done-ideas-no-open-slice) in one vitest run when a branch changes ideas/, tools/ci/known-red.json, tests/e2e/ or docs/, refusing with CHECKS_REFUSED.

## Files
tools/ci/mq-add-guard.ts, tests/repo/mq-add-guard.test.ts

## Outcome
mq-add checks now run the five idea-link repo tests in one vitest invocation when ideas/, tools/ci/known-red.json, tests/e2e/ or docs/ change (ideaLinkTests, tests/repo/mq-add-guard.test.ts).
