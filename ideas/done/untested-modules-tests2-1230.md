---
status: done
added: 2026-12-30
priority: low
size: S
sim: no
class: test
---
# Fourteen small modules had no direct test

Add direct tests for every module `pool:check --next` listed as untested: history-entry, pause-aside, first-run-pad,
gave-up-note, replay-viewer-share, text-backing, cast-edge, pad-leave-close and the tools/sim files balance-heroes,
level-order-cli, lock-search, tour-modes-cli, tour-real-fights-cli, tour-real-fights-compare.

## Outcome

No fault found in the src modules. The sim tools had input faults, fixed and filed in
[sim-tool-bad-input-1230](sim-tool-bad-input-1230.md). Tests: the matching *.test.ts beside each src module and under tests/sim/.
