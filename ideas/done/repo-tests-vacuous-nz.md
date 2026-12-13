---
status: done
added: 2026-12-13
priority: low
---

# Two tests/repo tests pass vacuously

`pool-next-unmoved-sweep.test.ts` returned early for slugs already moved out of ideas/brainstorm (3 of 4); the stale slugs are dropped and the
test now asserts the listed file exists. `portrait-rig.test.ts` returned early for a hero missing from the manifest; it now expects the entry url.
