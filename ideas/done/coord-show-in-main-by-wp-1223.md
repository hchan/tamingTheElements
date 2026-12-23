---
status: done
priority: low
added: 2026-12-23
---

# coord:show classes a failed branch as in-main when its WP is done on main

## Problem

coord:show counted a branch as in-main only by commit ancestry or patch id, so rebuilt work looked failed forever (84 failed unqueued branches).

## Fix

tools/ci/unqueued-classify.ts: a failed branch whose WP id (queued or derived) or whose own commit-subject `(<WP>)` suffix is in a `Merge ... (<WP>)` subject on main or is ideas/done/<WP>.md is classed in-main. The sets are built once per run (one `git log main --merges`, one `git ls-tree`).

## Test

tests/repo/unqueued-classify.test.ts, "WP done on main (in-main by WP)" (two cases, both fail on old main).

## Outcome

Done. coord:show --failed on this machine: before in-main 13, superseded 19, rebuild 26, other 25, conflict 2; after in-main 58, rebuild 11, other 16.
