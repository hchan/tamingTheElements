---
status: done
added: 2026-11-12
priority: medium
---

# Stun (dizzy) bar

Source of the idea: Street Fighter II / Marvel vs Capcom. A hidden stun meter fills from hits and breaks into a short dizzy state, so pressure has a payoff and the guard-break fits a family. Visible bar under the health bar.

## Progress (stun-c1)

View-model built: `src/game/app/stun-bar-model.ts` (+ test), written against the `StunMeterReading` interface. The sim has NO stun meter (only crowd-control stun statuses), so a sim brief is needed: per-entity stun meter fed by hits, decay, dizzy state; not added here. HUD drawing is a later step.

## Remaining (2026-11-27)
Goal: C1 stun meter in the sim, then HUD bar.
Next step: sim brief for a per-entity stun meter (hits, decay, dizzy state) behind stun-bar-model.ts's StunMeterReading. ideas/done/ai-stunned-overlap-open-field.md is sim-blocked on the same sim slot (AI step-apart in open field).
Files: src/core sim and data, src/game/app/stun-bar-model.ts, HUD. Size L. Sim-blocked: yes. Shared files: src/core/version.ts, goldens.

## Progress (sf-stun-dizzy-bar, 2026-11-30)

- DONE slice: stun bar HUD geometry (pure, not mounted)

Sim brief written: `docs/design/stun-meter.md` (state fields, rules, starting numbers, files, tests). Still sim-blocked; the sim builder and HUD step follow it.

## Progress (design-doc-drift-tests, 2026-12-02)

Pinned `docs/design/stun-meter.md` interface fields to `StunMeterReading` with tests/repo/stun-meter-doc.test.ts.

**Closed 2026-12-09 (owner: brainstorm list must shrink):** dropped, not needed for the Dec 31 release (release-cut plan, DROP list). Reopen by moving back to ideas/brainstorm/.
