---
status: done
priority: medium
added: 2026-12-12
---

# Echo Resonance Chime: Guide and HUD read the exported flag

## Problem

src/core/index.ts now exports RESONANCE_CHIME_ENABLED and CHIME_OWNER, but the Guide (guide-data.ts) and HUD trap flags (kit-names.ts) still leave the chime out, so turning the flag on would show no Resonance Chime help text.

## Proposed fix

Mirror the Dust Devil wiring: add `chime` to SignatureFlags and REAL, push CHIME_OWNER first in enabledSignatureHeroes (hero order echo, cyclonius, fiara), add chime to REAL_TRAP_FLAGS, fix the stale comments (shell and gnarl remain unexported). The flag stays off, so the shipped Guide is unchanged.

## Test

src/ui/screens/guide-data.test.ts: chime on gives echo and a Resonance Chime Trap-card variant; off leaves the four element traps. Both new tests failed before the change.
