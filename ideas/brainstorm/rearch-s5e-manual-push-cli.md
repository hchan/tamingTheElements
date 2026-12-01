---
status: idea
added: 2026-11-30
---

# push:main CLI, skill and pre-push hook on pushToMain

Slice of [rearch-evidence-and-single-pusher](rearch-evidence-and-single-pusher.md) (slice 5e).

## Problem

- Manual pushes (the `push-to-main-and-deploy-if-green` skill, a hand-typed `git push`) do not take the `push-main` lease or consult the evidence ledger.
- A manual push can therefore race the 02:00 job or the fix loop, or push a sha with no green evidence.
- Current state to verify first: `tools/ci/push-main.ts` already exists; check whether it wraps `pushToMain`, whether `package.json` exposes `push:main`, and whether the skill and a hook point at it.

## Proposed fix

- Make `tools/ci/push-main.ts` a thin CLI over `pushToMain` (default sha = `main` HEAD, `why` from a `--why` flag), printing `explainPush` lines on refusal and exiting non-zero on `blocked`, `lease-held` and `push-failed`.
- Add the `push:main` script (this touches `package.json`, so the builder needs the +deps style carve-out from the coordinator).
- Point the skill text at `pnpm push:main` instead of raw `git push`.
- Optional pre-push hook that refuses a push to main unless it came from the CLI (env marker), with a documented override for the owner.

## Test

- A repo test that the skill file names `pnpm push:main` and no bare `git push origin main`.
- CLI test with fake deps: refused when the ledger has no evidence, lease taken and released when allowed, exit codes per outcome.
