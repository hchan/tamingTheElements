---
status: done
added: 2026-11-29
---

# Versus abilities checks move to the dom test

sim: no | size: small

Add the title, accessible-name and banned-word checks to src/ui/screens/arcade-versus-abilities.dom.test.ts, delete tests/e2e/versus-abilities.spec.ts and its one-line entries in tools/ci/test-tiers.json, e2e-durations.json and touched-specs.json (shared JSON: one agent only). Fails without it: change the title text and the dom test goes red.
