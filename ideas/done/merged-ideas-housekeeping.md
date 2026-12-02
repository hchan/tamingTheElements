---
status: done
added: 2026-12-02
sim: no
size: S
---

# Merged ideas left in brainstorm: move them and warn builders

Problem: `pool:check --next` printed "merged but idea not moved to done" for four ideas (arena-decor-layer-not-rendered, nightly-four-nights-no-pass, nightly-push-rest-tier-it-fails, redmain-fix-status-on-unactionable-red). The check is informational only (tools/ci/pool-check.ts:530, `mergedUnmoved` at :238); merge:queue never requires the move, and builders skipped `idea:move`.

Proposed fix: move the three delivered ideas to done, leave nightly-four-nights-no-pass (diagnosis only, fixes proposed) with a Status note, and make `builder:result` warn on stderr when a branch commit subject ends `(<slug>)` while the idea file is still in brainstorm or in-progress (`unmovedIdeaWarnings` in tools/ci/builder-result.ts).

Test: tests/repo/builder-result-unmoved-idea.test.ts (fails without the function) plus tests/repo/ideas-queue.test.ts.
