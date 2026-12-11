---
status: done
priority: low
added: 2026-12-08
---
# e2e-shot-names tolerates torn results.json

`namedShots` parses results.json unguarded; a truncated or wrong-shape file throws and stops the PC report. Return [] instead; non-array suites/specs/tests/results/attachments count as empty.
