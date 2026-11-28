---
status: in-progress
added: 2026-11-12
---

# Stun (dizzy) bar

Source of the idea: Street Fighter II / Marvel vs Capcom. A hidden stun meter fills from hits and breaks into a short dizzy state, so pressure has a payoff and the guard-break fits a family. Visible bar under the health bar.

## Progress (stun-c1)

View-model built: `src/game/app/stun-bar-model.ts` (+ test), written against the `StunMeterReading` interface. The sim has NO stun meter (only crowd-control stun statuses), so a sim brief is needed: per-entity stun meter fed by hits, decay, dizzy state; not added here. HUD drawing is a later step.
