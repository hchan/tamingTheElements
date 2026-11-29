---
status: done
added: 2026-11-29
---

# Nightly watcher: manual `pmset sleepnow` daytime check (owner-run)

sim: no | size: small (10 min manual) | blocked-by: owner at the Mac by day

The only remaining item of [nightly-watch-live-sleep-test](../done/nightly-watch-live-sleep-test.md). The code change shipped (`gpu:wait` retries unreachable polls for TTE_JOBS_UNREACHABLE_MS, default 15 min, with fake-ssh tests). Still owed, owner-run by day: start a long cpu-lane job, run `pmset sleepnow` for about 10 min, then check `nightly-watch.log` shows the watcher resumed and no early collect fired. If `gpu:wait` exits 1 after a post-wake ssh failure, file a fix against tools/gpu-queue/jobs.ts.

Closed (2026-11-29): the verdict tool tools/ci/nightly-watch-sleep-verify.ts and tests/repo/nightly-watch-sleep-verify.test.ts already shipped (commit 5c3a736db). The real `pmset sleepnow` run stays owner-run: after wake run `tsx tools/ci/nightly-watch-sleep-verify.ts <nightly-watch.log> --job-running`.
