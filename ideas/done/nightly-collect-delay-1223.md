---
status: done
priority: low
added: 2026-12-23
---

# Nightly e2e result collected 17.7 min after Playwright ends

## Problem

On the 12-23 nightly full e2e (sha 1692962, job raw-20261223-141947-full-68fff0) Playwright finished but the result was collected about 17.7 min later.

## Proposed fix

Measured cause: the run was red, so `gpu:wait` exited 1; the watcher's real runner returned `stderr: ''`, so `waitSaysEnded` never saw `job <id>: failed (rc 1)`, and nightly-watch.log shows "gpu:wait failed with exit 1; not collecting" (same for 12-21 and 12-22 red jobs). Collection then waited for another trigger. Already fixed by commit 1b05b57e8 (nightly-watch-stderr-collect-1223, in main, after that run). Nothing more to change here.

## Test

tests/repo/nightly-watch.test.ts "a real gpu:wait exit 1 with the failed line on stderr leads to exactly one collect-and-fix" (shipped with 1b05b57e8).

## Progress

Measured from .git/tte-gate/nightly-watch.log and nightly-history.jsonl; duplicate of the shipped fix. The separate 7.1 min queue/setup before Playwright is PC queue wait, not collect, and is not covered here.

## Outcome

Duplicate of the shipped fix nightly-watch-stderr-collect-1223; its test is the one named under Test. No new code.
