---
status: idea
added: 2026-12-22
priority: low
class: process
---
# Watch the nightly load flakes

Eight e2e specs (arcade, arcade-defence, arcade-pan, arcade-tag, arcade-trap, pause-menu, perf) failed on nightly 12ca251 only because builder short runs overlapped the full run. Stress runs (`e2e:flake --repeat 20`) passed everywhere, see [e2e-load-flakes-stress-1221](../done/e2e-load-flakes-stress-1221.md). They stay open P2 entries in `tools/ci/known-red.json`, linked here.

Done when: the specs stay green for 5 more nightly runs (close the known-red entries), or one fails again on an idle PC, in which case fix it for real.
