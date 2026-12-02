---
status: done
added: 2026-12-01
sim: no
size: S
---

# gpu:admin cancels other owners' stale PC jobs

## Problem

The coordinator cannot cancel other owners' stale PC jobs: `gpu:cancel` exits 77 and `gpu:admin` only pauses or resumes the gpu group. Orphans from finished builders sat queued for hours.

## Proposed fix

Let `gpu:admin` cancel any job with the admin token (coordinator only), and log each cancel. It complements the T3 reaper.

## Test

With the admin token, `gpu:admin cancel <id>` cancels a job owned by another user and writes a log line; without the token it still exits 77.
