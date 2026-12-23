---
status: done
priority: low
added: 2026-12-23
---

# gate:builder-lite runs the repo guards mq-add checks (file-size caps, ideas-queue) so builders see rc 85 causes before queueing

## Problem

mq-add refuses with rc 85 when a tests/repo guard mapped to the changed files is red, but builder-lite never ran them, so builders learned it at queue time (4 attempts in one case).

## Proposed fix

builder-lite adds a `repo-guards` step running guardList(mapped) from mq-add-guards-precheck-pure (same list, same refusal text via guardsRefusal).

## Test

tests/repo/builder-lite.test.ts "runs the mq-add pre-queue guard set".

## Outcome

builder-lite now has a repo-guards step using the mq-add guard list. Test: tests/repo/builder-lite.test.ts.
