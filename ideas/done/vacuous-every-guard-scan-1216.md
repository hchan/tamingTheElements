---
slug: vacuous-every-guard-scan-1216
status: done
added: 2026-12-16
sim: no
priority: low
---
# Guard vacuous every-assertions against empty inputs

Added non-empty guards before loops over legacy fixture tables in board, progression, characters, chapters-settings, elements-ids, damage and objectives tests so an emptied source fails instead of passing vacuously. Three proven red by emptying the input.
