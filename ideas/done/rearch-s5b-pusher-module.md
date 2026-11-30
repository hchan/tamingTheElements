---
status: done
added: 2026-11-30
---
# Pusher module: one lease-guarded push to origin/main (re-architecture slice 5b)

`tools/ci/pusher.ts` exports `pushToMain(d, sha, why)`: takes the shared `push-main` lease (tools/ci/lease.ts, `<common>/tte-locks`), fetches, re-checks origin/main is an ancestor of sha, verifies the token, runs the plain fast-forward `pushArgsFor(sha)`, releases in `finally`. Returns a typed `PushOutcome` (pushed, already-on-origin, lease-held, blocked, push-failed). Lease fs errors fail open (`lease: 'bypassed'`).

## Progress

- DONE: tools/ci/pusher.ts, tests/repo/pusher.test.ts.
- OPEN: wire the module into nightly-push.ts and nightly-fix-land.ts (callers keep `dispatchPages`); owned by the builder holding nightly-push.ts.
