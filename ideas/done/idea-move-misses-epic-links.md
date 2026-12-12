---
status: done
priority: medium
added: 2026-12-12
sim: no
size: S
---

# idea:move misses links in ideas/epics and plain parent references

## Problem

`idea:move` (and idea-move-stale) loaded only brainstorm, in-progress and done, so relative links in `ideas/epics/*.md` were never repointed, and bare path references (front-matter `parent: ../brainstorm/x.md`, prose "Parent: ../brainstorm/x.md") outside markdown links were skipped. Moving signature-slot3-fiara left two epic links and one parent reference broken until hand-edited.

## Proposed fix

Planner loads `epics` as a scan-only folder (shared `loadIdeaFiles`, never a move source) and `rewriteLinks` also repoints bare `./` and `../` `.md` paths outside code spans and fences. Done in tools/ci/idea-move.ts.

## Test

tests/repo/idea-move.test.ts, "epics and bare path references": epic links, front-matter `parent:` and prose reference repointed; fails without the fix.

Loader test: tests/repo/idea-move.test.ts "idea:move loadIdeaFiles" builds a fixture ideas/ tree with an epic and fails if `epics` leaves IDEA_SCAN_FOLDERS.
