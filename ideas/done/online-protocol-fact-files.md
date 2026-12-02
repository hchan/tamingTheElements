---
status: done
added: 2026-12-02
---
# Online protocol doc: fact citations name files that no longer exist

## Problem
docs/ONLINE-PROTOCOL.md cites `rooms.ts` in `[fact: ...]` tags, but the room rules live in `src/core/relay/rooms-rules.ts`. Nothing checks that a cited file exists, so citations rot.

## Proposed fix
Point the citations at `rooms-rules.ts`, and add tests/repo/docs-fact-basenames.test.ts: every backticked `*.ts` inside a `[fact: ...]` in docs/*.md must match a git-tracked file path or basename.

## Test
tests/repo/docs-fact-basenames.test.ts fails on the current doc and passes after the citation fix.
