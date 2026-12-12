---
status: brainstorm
added: 2026-12-11
sim: no
size: S
priority: medium
---

# gpu submitRaw upload retry: can it create a duplicate job?

Problem: `submitRaw` (tools/gpu-queue/client.ts) retries `uploadTar` through `retryConnect`; `isTransientConnect` treats empty stderr as transient, so an upload that died mid-stream (5-minute timeout) is resent. If the first upload reached the server, would a second job appear?
