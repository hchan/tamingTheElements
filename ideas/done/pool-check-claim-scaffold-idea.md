---
status: done
added: 2026-11-30
---

# pool:check --claim --scaffold-idea writes the missing idea file

Files: tools/ci/pool-check.ts, tools/ci/pool-scaffold-idea.ts, docs/OPTIMISTIC-CI.md. Sim: no.

## Problem

Builders repeatedly hit `pool:check --claim` exit 13 (no idea file) and must hand-write `ideas/brainstorm/<slug>.md` first.

## Proposed fix

Opt-in `--scaffold-idea "<title>"`: when exit 13 would be returned, write `ideas/brainstorm/<slug>.md` (front matter `status: idea`, body Problem / Proposed fix / Test), print the path, continue the claim. Never overwrite, refuse an invalid slug.

## Test

Pure template and writer tests in tests/repo/pool-check-scaffold.test.ts, with a mutation check.
