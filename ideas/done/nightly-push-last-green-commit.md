---
status: done
added: 2026-11-29
size: S
sim: no
---
# Nightly push: push the last tested-green commit when the newest run is red only in unrelated specs

Split from nightly-push-blocked-unrecorded-reds. On 2026-11-28 a RED full e2e (15 reds, all green again by day on 2026-11-29, so likely load-related or since fixed) blocked the push and origin/main did not move from 2026-11-26. Consider letting the push job push the newest commit that was green in a previous run when the newest run is red only in specs untouched by the diff since that commit. Needs a design for what "unrelated" means (changed files vs spec imports) and a test in tools/ci.

## Status 2026-11-29
Shipped earlier: pushLastGreen, lastCleanRun, carriedOverRed, stale-green skip (abf406759). Shipped now: pure `redsAreUnrelated` in tools/ci/nightly-red-unrelated.ts (spec or direct relative import in the diff means related; unknown or global config change means related) with tests. Remaining: wiring into the push decision, see nightly-push-red-unrelated-wiring.md.

Done 2026-11-29 (stale sweep): remaining wiring shipped in 73585fefd (nightly-push-red-unrelated-wiring.md).
