---
status: done
added: 2026-12-02
---

# known-red entries must match a real spec and title

## Problem

Nothing checked that tools/ci/known-red.json entries name a real spec file and test title.

## Proposed fix

Added a repo test that checks each known-red entry against a real spec and title, with a fixture tests/repo/fixtures/known-red-title.fixture.txt.

## Test

tests/repo/known-red-titles-exist.test.ts.
