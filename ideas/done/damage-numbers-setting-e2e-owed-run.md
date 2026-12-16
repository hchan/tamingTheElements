---
status: done
added: 2026-12-16
sim: no
priority: medium
---

# Run damage-numbers-setting e2e on the PC (owed)

tests/e2e/damage-numbers-setting.spec.ts landed unrun: the router queue was busy for over 20 min (3 queued behind two long holders) and the job was cancelled. Run `pnpm e2e -- tests/e2e/damage-numbers-setting.spec.ts --repeat-each=3` with SHOT_DIR set, fix any red (the on/off probe is fx().numberBoxes; a fight may need more ticks before a number appears), and look at the two shots.

## Result 2026-12-16

Verified on the PC via the router (owed-e2e-runs-1216); see the commit message for the run lines.
