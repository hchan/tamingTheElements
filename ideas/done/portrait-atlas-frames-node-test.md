---
status: done
size: S
added: 2026-11-30
---
# portrait-atlas-frames-node-test

Goal: move the "no missing frames" half of hero-portrait-shot (FRAME_NAME rows for the 10 PORTRAIT heroes) into a Node test over the atlas JSON, first step to a cheaper spec (about 940 s).
Files: new tests/repo/portrait-atlas-frames.test.ts (check no existing sprite-sheet test already covers it first).
Test: deleting one frame key from a copy of an atlas fixture fails it.
Acceptance: e2e unchanged this slice; follow-up trims it.

## Idea-file bodies (ready for ideas/brainstorm/<slug>.md)

=== training-late-session-handover.md
---
status: done
added: 2026-11-30
---

# Training: hand panel state to the session once it loads

Slice of [replays-and-training](../brainstorm/replays-and-training.md). The Training session loads async (`src/game/app/training.ts`), so a dummy mode, ghost or clip chosen before it loads is dropped (`session?.setMode/setGhost/setClip`). On load, push the current panel state (mode, ghost, clip) into the session.
Files: src/game/app/training.ts, src/game/app/training-clip.ts, new src/game/app/training-clip.test.ts. Size S. Sim: no.
Test: record and stop a clip with no session, then the session appears: setClip and setMode are called. Fails without the change.

=== tag-out-stinger.md
---
status: done
added: 2026-11-30
---

# Tag-out stinger (render only)

Slice of [sf-super-cinematics](../brainstorm/sf-super-cinematics.md) (tag-in stinger already ships in tag-view.ts). On `tagIn`, the outgoing hero gets a short fade and slide-out ghost toward its side. Reduced motion: fade only.
Files: new src/game/hud/tag-out-fx.ts + test, hook in src/game/hud/tag-view.ts (415 lines). Size S. Sim: no.
Test: pure pose curve, end tick and reduced-motion branch. Real-game 2v2 tag screenshot required.

=== tour-clear-counter-title.md
---
status: done
added: 2026-11-30
---

# World Tour clear counter and title tier

Slice of [titles-on-settings-and-results](../brainstorm/titles-on-settings-and-results.md). Persist a tour-clear count (default 0 for old saves) and add a title tier for clears. Ladder-rank titles are dropped: the rating is hidden (hidden-mmr.ts).
Files: src/game/app/tour-store.ts, src/ui/screens/titles.ts, tour-store.test.ts. Size S (M if the store needs a schema migration; check first). Sim: no.
Test: round-trip with and without the field; title for 0, 1 and 3 clears.

=== cc-dr-client-chip.md
---
status: done
added: 2026-11-30
---

# CC diminishing-returns chip from events (no core change)

Slice of [cc-dr-view-indicator](../brainstorm/cc-dr-view-indicator.md), its no-core alternative. A view tracker fed by `ccStarted.level` and `ccResisted` (immune) shows a DR or IMMUNE word chip per bucket in status-icons.ts; resets on rewind or spectator join. Replace with the core view field once the sim slot frees.
Files: new src/game/hud/cc-dr-tracker.ts + test, src/game/hud/status-icons.ts. Size S. Sim: no.
Test: half, immune, reset after the ward expires; chip word in status-icons.test.ts.

=== qa-r110-intro-remeasure.md
---
status: done
added: 2026-11-30
---

# Re-measure the round intro banner hold (QA r110 #11)

Slice of [qa-r110-shorter-intro-banners](../brainstorm/qa-r110-shorter-intro-banners.md). Main has ROUND_INTRO_TICKS = 70 (1.4 s). Measure on main in the real game (headless) how long input is held and whether the first move during FIGHT! is taken; record numbers and a screenshot, then close or narrow the parent.
Files: the parent idea file only. Size S. Sim: no.

=== portrait-atlas-frames-node-test.md
---
status: done
added: 2026-11-30
---

# Portrait atlas frame check in Node

Slice of [test-pyramid-shift-e2e-down](../brainstorm/test-pyramid-shift-e2e-down.md) item 1. Check in Node that each portrait hero's atlas has every action/direction frame the hero-portrait-shot e2e looks for (FRAME_NAME), as a first step to a cheaper spec (about 940 s). Check that no sprite-sheet test already covers it.
Files: new tests/repo/portrait-atlas-frames.test.ts. Size S. Sim: no.
Test: a missing frame key in a fixture copy fails it.

No src/core. No laptop gates; PC via the router or pnpm gpu:* only. Source: planner slices 2026-11-30.
