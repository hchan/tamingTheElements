---
status: done
added: 2026-12-15
sim: no
size: S
priority: high
---

# Test tiers: new e2e specs red

tests/repo/test-tiers.test.ts failed on main 8d13a3c: ui-css-screens-shots.spec.ts and versus-pick-best-captions.spec.ts had no entry in tools/ci/test-tiers.json. Both added as P2 (screenshot/caption checks). docs/TESTING.md already states a new spec needs a `files` entry, so no extra guard.
