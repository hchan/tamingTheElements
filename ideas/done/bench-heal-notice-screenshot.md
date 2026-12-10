---
status: done
priority: low
added: 2026-12-08
---

# Bench heal notice screenshot

Real-game headless proof of the bench-heal refusal line ("Partner already at full rest health") from [bench-heal-refusal-notice](bench-heal-refusal-notice.md). Spec: tests/e2e/bench-heal-notice.spec.ts (long gate: one 2v2 spec, no tag). It holds Down then Element with a full-health partner and asserts the swap notice text; the PNG goes to SHOT_DIR (default .scratch). The "no partner" and "Heal ready in N s" lines are covered by unit tests, not this spec.
