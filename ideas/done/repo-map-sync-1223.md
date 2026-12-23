---
status: done
priority: low
added: 2026-12-23
---

# docs/REPO-MAP.md: add one-line entries for source/tool files added on 2026-12-23 that it does not mention

## Problem

22 source and tool files added on 2026-12-23 had no REPO-MAP entry (the test only pins directories).

## Proposed fix

Three bullets in docs/REPO-MAP.md: mq-add prechecks, nightly and pool helpers, recent dark src files.

## Test

Docs only; tests/repo/repo-map.test.ts and links pass.

## Outcome

Added three bullets to docs/REPO-MAP.md covering the 22 uncovered files (tools/ci mq-add prechecks, nightly and pool helpers, dark src additions). No new test: docs only.
