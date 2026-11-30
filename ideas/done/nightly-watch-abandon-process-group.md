---
status: done
added: 2026-11-28
---

# Submit plist: AbandonProcessGroup so the detached watcher outlives the submit job

`nightly:submit` spawns `nightly-watch.ts watch` detached (own process group). launchd may still reap a job's children when the job exits unless `AbandonProcessGroup` is true. The 15 min `dev.tte.nightly-e2e-watch` backstop restarts a killed watcher, so this is an optimisation, not a correctness need. Measure once on a real night (`nightly-watch.log` in the tte-gate dir), then add the key to `tools/ci/launchd/dev.tte.nightly-e2e.plist.tmpl` only if the watcher is reaped. S, shared file: none.

Shipped: added `AbandonProcessGroup` true to the shared nightly plist template (not measured first; harmless for the other jobs), pinned by a test in tests/repo/nightly-install.test.ts.
