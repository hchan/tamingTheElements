---
status: brainstorm
added: 2026-12-11
sim: no
size: S
priority: medium
---

# gpu submitRaw: a retried upload that hits "already exists" is a success

Problem: if the first upload fully reached the server but the reply was lost, the retry gets exit 2 "already exists" from `cmd_submit_raw` and the client reports a failed submit although the job is queued (follow-up of ideas/done/gpu-upload-retry-idempotent.md).

Fix: in `submitRaw` (tools/gpu-queue/client.ts), on a retry attempt only, exit 2 with "already exists" for the same id returns the id (redacted stderr note). First-attempt exit 2 and all other codes are unchanged.

Test: tests/repo/e2e-router-poll-ssh-retry.test.ts with a fake ctl.py.
