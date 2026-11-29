---
status: in-progress
added: 2026-11-28
---

# Expose `ahead` from the queue client (needed by the short-lane queue path)

`tools/ci/e2e-route-remote.ts` now takes an optional `Deps.queue.ahead(rawId): Promise<number>` (jobs queued before ours) and
`TTE_E2E_VIA_QUEUE=short` falls back to the Mac only when it exists. The real `queueClient` in `tools/gpu-queue/client.ts` does
not provide it yet: `submitRaw` returns only the id, so today the short-lane queue path just waits in the queue. Add `ahead`
(read it from the submit-raw reply or a status call) and wire nothing else; the router needs no further change. Then run the
12-run style check from e2e-on-the-job-server.
