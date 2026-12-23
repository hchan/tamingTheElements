---
status: done
priority: low
added: 2026-12-23
---

# arcade-kit-usage test passes with the slime, tusks and flutter AI knobs off because generic trap rules also plant the hero's kind

## Problem

The placed-kind rows in arcade-kit-usage.test.ts stay green with ARCADE_AI_SLIME_ON, ARCADE_AI_TUSKS_ON or ARCADE_AI_FLUTTER_ON false, because the generic trap rules in arcade.ts also plant the hero's own kind. Only URCHIN off failed.

## Proposed fix

Add a crafted first-tick duel per hero (foe at a gap the hero's own rule answers; the rule has no random draw) and assert the AI presses trap.

## Test

src/core/agents/scripted-ai/arcade-kit-usage.test.ts, describe "the per-hero trap rule itself plants on the first tick". Each of the three fails with its own knob set false (measured), passes with defaults.

## Outcome

Done: src/core/agents/scripted-ai/arcade-kit-usage.test.ts gained three first-tick crafted-duel tests (ishimi 60 px, pax 110 px, fiara 200 px). Measured: each fails alone with its own knob (ARCADE_AI_SLIME_ON, ARCADE_AI_TUSKS_ON, ARCADE_AI_FLUTTER_ON) set false, and all pass with defaults. No production code changed.
