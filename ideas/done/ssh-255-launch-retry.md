---
status: done
added: 2026-12-01
---

# ssh 255 launch retry

## Problem

The e2e job launch (`start.sh` over ssh, in `submit` of tools/ci/pc-remote.ts, called by `runRemote` in tools/ci/e2e-route-remote.ts) failed outright on a transient handshake reset (exit 255, stderr `kex_exchange_identification`, `Connection reset by peer`, `Connection closed by remote host`). The result fetch already retried ssh 255; the launch did not, so one dropped handshake lost the whole run.

## Proposed fix

`tools/ci/ssh-retry.ts` holds the shared policy (`SSH_RETRIES` 3, `SSH_RETRY_DELAY_MS` 2000, used by the fetch retry too) and `launchWithRetry`, which retries only exit 255 whose stderr is a handshake reset (the remote command never ran, so no job starts twice). `pc-remote.ts` now captures ssh stderr (still echoed) and wraps the `start.sh` launch. Any other 255 or error keeps today's behaviour. The delay is injectable.

## Test

tests/repo/e2e-launch-retry.test.ts: 255+kex twice then 0 succeeds; 255 without handshake text, and non-255 codes, do not retry; gives up after the shared count.
