---
status: done
priority: low
added: 2026-12-10
sim: no
size: S
---

# Ideas triage close batch 17

Scanned the 63 brainstorm ideas (skipping signature-slot3-*, archon-*, roster24-*), verified on main.

Closed (1): [training-combo-trainer-drills](training-combo-trainer-drills.md): view slice and sim slice both merged (done twins exist, flag `xTrainingHitStun` in src/core/flags.ts, default off so no SIM_VERSION bump); forced-guard recorded as not needed.

Left open, with reasons:
- split-pc-gate-ts, split-pool-check-ts: files still 767 / 696 lines, frozen.
- ideas-union-repeats-edited-lines: merge-queue-pure.ts fix still open, frozen.
- nightly-precheck-frozen-callers: only nightly-fix-attempt.ts uses readPrecheckChecked; the three named callers remain.
- stop-hook-tl-configurable-limit, stop-hook-pool-count-matches-listagents: hook still hard-codes the 5 s cap; count and dedupe unverified.
- skill-name-clash-4060: owner decision, both skills still exist.
- originals-super-cutins: echo pending, cyclonius/fiara rejected (art-gated).
- support-bench-heal, summon-temporary-minions, mvc-*, hot-dot-abilities, training-frame-data-sim-cast-phase: go-live or wiring still open or owner-gated.
- art ideas (ouroth, treenoc, wispera-*, hero-sd-v3, splash-and-montage): art-session owned.
- live-*, lobby-*, online-p2, chat-lobby: need the relay.
