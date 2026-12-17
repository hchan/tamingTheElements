---
status: in-progress
added: 2026-12-17
priority: low
size: S
sim: no
---

# bake-rig: pin hashQ known-output vectors

`tests/repo/bake-rig-smooth-prep.test.ts` compared `hashQ(1,2,3,4)` with itself (always green). Replace it with pinned outputs for a few inputs (as `e2e-port-fnv-remote.test.ts` pins fnv1a), and prove it bites by changing a mixing constant temporarily. Tests only; `hashQ` behaviour unchanged.
