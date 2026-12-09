---
status: done
added: 2026-12-02
sim: no
size: S
---

# e2e-red-inbox RedRow stores file:line only; add the failing test title

## Problem

RedRow in tools/ci/e2e-red-inbox.ts holds `files: string[]` (file:line from failingFiles) but no test title, so red detail built from the inbox cannot name the failing test and a reader must open the spec at that line.

## Proposed fix

Add an optional `titles: string[]` (parallel to files) filled from the same result source failingFiles reads (e2e-failure-detail resultFiles); keep old rows readable (field optional) and show titles where the inbox is summarised.

## Test

Unit test: appendE2eRed with a results fixture containing a failing test writes a row whose titles include that test's title; an old row without titles still parses and renders.

## Outcome

Duplicate: already built by e2e-red-inbox-test-title (be480a9ac, titles stored) and e2e-red-inbox-summary-titles (bed4bfba0, titles shown). No code change.
