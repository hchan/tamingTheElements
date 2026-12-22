---
status: done
added: 2026-12-21
priority: high
---

# Step the move-backward e2e deterministically (e2e-30min-move-backward-step-1221)

tests/e2e/move-backward.spec.ts sampled with `expect.poll` and a requestAnimationFrame `sample()` under up to 8 s polls. Convert both
tests to `?manual=1` plus `arena.step(n, [cmd, 0])` batches, same assertions, no poll timeouts.

## Outcome

tests/e2e/move-backward.spec.ts now opens with `manual=1`, steps the intro, holds Cmd.left/right for 40 ticks and samples 60 ticks
(one step plus one frame each). Describe timeout 150 s -> 60 s. Before (PC, sha 6be8ae5): 26.2 s + 19.9 s = 46.1 s of test time
(50.5 s run). After: 12.1 s + 7.8 s = 19.9 s (24.3 s run); see the builder report for the two committed-sha reruns.
