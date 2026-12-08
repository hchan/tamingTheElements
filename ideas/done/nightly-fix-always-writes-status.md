---
status: done
added: 2026-12-02
---

# The 05:00 fix loop ends with no status and hides why the night did not push

## Problem

When the 23:00 precheck failed the nightly is `not-run`. prepNight then returned 0 at three early returns without writing a fix status, so the push blocker was the generic "fix loop ended without a status" and the real reason was hidden.

## Proposed fix

New fix state `nothing-to-fix`; the nothing-to-do and stale early returns write a fresh status whose blocker is the nightly reason ("nightly not-run: precheck failed at X; not submitted"). The 05:00 slot skips the fix loop on a not-run or pending nightly and appends a `NO VERDICT <reason>` notify line. A green night and a dry run write nothing; the "already handled" return keeps the earlier real status.

## Test

tests/repo/nightly-fix-nothing-to-fix.test.ts and tests/repo/nightly-diagnose-slot-no-verdict.test.ts (both fail without the change).
