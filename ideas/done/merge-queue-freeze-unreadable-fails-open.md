---
status: done
added: 2026-12-02
---

# Merge-queue freeze read treats a corrupt pc-gate status as not frozen

## Problem

tools/ci/merge-queue-pure.ts (about line 64-67) reads the PC gate freeze from `pc-gate-status.json`; its doc says "a missing or unreadable file means not frozen". A torn file therefore lifts the freeze silently. Same shape in `readNightly` (tools/ci/pc-gate.ts:146-152): a corrupt `nightly-status.json` reads as `idle`, so a tick may run during a pending nightly. The file was frozen for the pc-gate-torn-state-visible WP, so not changed there.

## Proposed fix

Distinguish missing (ENOENT, not frozen) from unreadable (corrupt): the latter counts as frozen and the merge queue prints `pc-gate: UNREADABLE state <file>`. For `readNightly`, treat unreadable as `pending` with a visible line.

## Test

A corrupt `pc-gate-status.json` makes the merge-queue freeze check return frozen with a reason naming the file; a missing one stays not frozen.
