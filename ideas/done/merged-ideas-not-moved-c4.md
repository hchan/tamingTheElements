---
status: done
added: 2026-12-01
sim: no
size: S
---

# Four merged ideas still sit in ideas/brainstorm (batch c4)

## Problem

`pool:check --next` reports four ideas as "merged but idea not moved to done": arena-decor-layer-not-rendered (f970a4502), nightly-four-nights-no-pass (55e4c600c), nightly-push-rest-tier-it-fails (76fbcfbf3), redmain-fix-status-on-unactionable-red (f8a5ed4de). Their merges are on main, but the idea files were never moved, so the queue lists them as open work.

## Proposed fix

For each slug, confirm with `git merge-base --is-ancestor <sha> HEAD` that the merge is on main and that the merged work covers the idea, then `pnpm idea:move <slug> done`. All four ancestors verified. Follow-ups already have their own ideas (arena-floor-look-after-noise-fix; per-night reruns are briefs inside the diagnosis file; the tier-aware push fix lives in nightly-tier-ledger-and-push-check).

## Test

Save `pool:check --next | grep 'not moved to done'` before and after in `.scratch/merged-ideas-not-moved-c4/`: before lists the four, after lists none.
