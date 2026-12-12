---
status: done
added: 2026-12-11
sim: no
size: S
priority: medium
---

# gpu submitRaw upload retry: can it create a duplicate job?

Problem: `submitRaw` (tools/gpu-queue/client.ts) retries `uploadTar` through `retryConnect`; `isTransientConnect` treats empty stderr as transient, so an upload that died mid-stream (5-minute timeout) is resent. If the first upload reached the server, would a second job appear?

## Finding (2026-12-11): no duplicate job is possible

- The job id is stable across retries: `cmd` is built once before `retryConnect` with `rawName(id)` (tools/gpu-queue/client.ts:281-283, `rawName` at :170 returns the caller's id unchanged), so every try sends the same `submit-raw ... <id>`.
- The server refuses a second submit with that id: `cmd_submit_raw` does `os.path.exists(offload_dir(args.id))` then `Exit(2, "job ... already exists")` (tools/gpu-queue/ctl.py:747-748), before any pueue add. The dir is created at :749 before extraction and removed on a failed extract (:755-758), and the queue add happens only after the full upload under `queue_lock` (:760+).
- So a retry after a first upload that reached the server cannot add a second job. A retry after a half upload cleans up (dir removed) and then succeeds normally.

Residual (not a duplicate): if the first upload fully succeeded server-side but its reply was lost, the retry exits 2 ("already exists"), surfaced as a failed submit although the job is queued. Same-tree dedupe (tte-key, ctl.py:760-770) does not apply because the id check comes first. Left as is: exit codes unchanged, and the stale-queued watchdog reaps the orphan. A possible follow-up is treating exit 2 "already exists" on a retry attempt as success and returning the id.
